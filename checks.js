// Tests the built geometry itself, not the plan it came from.
import { solids, leaves } from './build.js';

function tris(g) {
  const p = g.attributes.position.array, n = g.attributes.normal.array, i = g.index.array, out = [];
  for (let t = 0; t < i.length; t += 3) out.push([i[t], i[t + 1], i[t + 2]].map(v => [p[v * 3], p[v * 3 + 1], p[v * 3 + 2], n[v * 3], n[v * 3 + 1], n[v * 3 + 2]]));
  return out;
}
const key = v => v.slice(0, 3).map(c => Math.round(c * 1e4)).join();

// Closed skin: each edge is walked once in each direction. Outward: volume is positive and stored normals agree with the winding.
export function skin(g) {
  const E = new Map(); let vol = 0, flipped = 0, T = tris(g);
  for (const [a, b, c] of T) {
    for (const [p, q] of [[a, b], [b, c], [c, a]]) { const k = key(p) + '|' + key(q); E.set(k, (E.get(k) || 0) + 1); }
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    vol += (a[0] * n[0] + a[1] * n[1] + a[2] * n[2]) / 6;
    if (n[0] * a[3] + n[1] * a[4] + n[2] * a[5] <= 0) flipped++;
  }
  let open = 0; for (const [k, c] of E) { const [p, q] = k.split('|'); if ((E.get(q + '|' + p) || 0) !== c) open++; }
  return { triangles: T.length, open, flipped, volume: vol };
}

// Distances from a point along one axis to every surface crossed.
export function ray(T, o, axis, dir) {
  const [u, v] = [0, 1, 2].filter(a => a !== axis), hits = [];
  for (const [a, b, c] of T) {
    const s = (p, q) => (q[u] - p[u]) * (o[v] - p[v]) - (q[v] - p[v]) * (o[u] - p[u]);
    const d1 = s(a, b), d2 = s(b, c), d3 = s(c, a);
    if (!((d1 > 0 && d2 > 0 && d3 > 0) || (d1 < 0 && d2 < 0 && d3 < 0))) continue;
    const d = (a[axis] - o[axis]) * dir; if (d > 1e-6) hits.push([d, a[3 + axis] * dir]);
  }
  return hits.sort((p, q) => p[0] - q[0]);
}

export function runChecks(plan) {
  const S = solids(plan), H = plan.heights, L = leaves(plan), T = Object.fromEntries(Object.entries(S).map(([k, g]) => [k, tris(g)]));
  const skins = Object.entries(S).map(([name, g]) => ({ name, ...skin(g) }));

  // 2.5 cm map of the walls at a height, sampled from the wall mesh by casting along x.
  const step = 0.025, x0 = -0.6, z0 = -1.2, nx = Math.ceil(16.4 / step), nz = Math.ceil(9 / step);
  const slice = y => {
    const m = new Uint8Array(nx * nz), cut = T.walls.filter(t => Math.min(t[0][1], t[1][1], t[2][1]) < y && Math.max(t[0][1], t[1][1], t[2][1]) > y);
    for (let k = 0; k < nz; k++) { const h = ray(cut, [x0, y, z0 + (k + .5) * step + 1.3e-4], 0, 1); let e = 0;
      for (let i = 0, inside = 0; i < nx; i++) { const d = (i + .5) * step; while (e < h.length && h[e][0] < d) inside += h[e++][1] < 0 ? 1 : -1; if (inside > 0) m[i * nz + k] = 1; } }
    return m;
  };
  const stamp = (m, b, r = 0) => { for (let i = 0; i < nx; i++) { const x = x0 + (i + .5) * step; if (x < b[0] - r || x > b[2] + r) continue; for (let k = 0; k < nz; k++) { const z = z0 + (k + .5) * step; if (z >= b[1] - r && z <= b[3] + r) m[i * nz + k] = 1; } } };
  const flood = (m, x, z) => { const s = [Math.floor((x - x0) / step) * nz + Math.floor((z - z0) / step)], seen = new Uint8Array(m.length); if (m[s[0]]) return seen; seen[s[0]] = 1;
    while (s.length) { const c = s.pop(), i = Math.floor(c / nz), k = c % nz; for (const [a, b] of [[i + 1, k], [i - 1, k], [i, k + 1], [i, k - 1]]) { if (a < 0 || b < 0 || a >= nx || b >= nz) continue; const q = a * nz + b; if (!m[q] && !seen[q]) { seen[q] = 1; s.push(q); } } } return seen; };
  const mid = r => [(r.box[0] + r.box[2]) / 2, (r.box[1] + r.box[3]) / 2], cell = ([x, z]) => Math.floor((x - x0) / step) * nz + Math.floor((z - z0) / step);
  const indoor = plan.rooms.filter(r => !/foyer|balcony|wash/.test(r.id)), openPlan = ['entry', 'drawing', 'kitchen', 'store'];

  // Shut every door and window: air must stay in its own room, at three heights.
  const leaks = [];
  for (const y of [0.05, 1.0, 2.0, 2.85]) {
    const m = slice(y);
    plan.doors.forEach(d => stamp(m, d.box)); plan.windows.forEach(w => stamp(m, w.box));
    for (const r of indoor) { const f = flood(m, ...mid(r)); if (f[0] || f[nx * nz - 1]) leaks.push(`${r.name} to outside at ${y} m`);
      for (const q of plan.rooms) if (q !== r && !(openPlan.includes(r.id) && openPlan.includes(q.id)) && f[cell(mid(q))]) leaks.push(`${r.name} to ${q.name} at ${y} m`); }
  }

  // Walls must meet the floor and the ceiling, with a surface above and below every wall top.
  const seat = []; for (const w of plan.walls) if (!w.h) { const c = [(w.box[0] + w.box[2]) / 2 + .003, 0, (w.box[1] + w.box[3]) / 2 + .003]; const top = Math.max(...T.walls.flat().map(v => v[1])); if (Math.abs(top - H.ceiling) > 1e-4) seat.push('top'); if (!ray(T.floor, [c[0], .5, c[2]], 1, -1).length) seat.push('floor'); }

  // Doorways: clear width between everything solid, leaves included, and a 50 cm wide person walking through.
  const blocks = L.map(l => [l.box[0], l.box[2], l.box[3], l.box[5]]);
  const doors = plan.doors.map(d => {
    const [a, b, c, e] = d.box, alongX = c - a > e - b;
    const obstacles = [...tris(S.walls), ...tris(S.floor)]; let clear = Infinity, height = Infinity;
    const own = blocks;
    const centre = d.sliding ? [d.side === 'left' ? a + (c - a) / 4 : c - (c - a) / 4, (b + e) / 2] : [(a + c) / 2, (b + e) / 2];
    for (const y of [0.1, 1.05, 2.05]) for (const t of [-0.3, -0.03, 0, 0.03, 0.3]) {
      const o = alongX ? [centre[0], y, centre[1] + t] : [centre[0] + t, y, centre[1]], ax = alongX ? 0 : 2;
      const dist = s => { let m = ray(obstacles, o, ax, s)[0]?.[0] ?? 9; for (const q of own) { const [lo, hi, l2, h2] = alongX ? [q[0], q[2], q[1], q[3]] : [q[1], q[3], q[0], q[2]], p = alongX ? o[2] : o[0]; if (p > l2 && p < h2) { const g = s > 0 ? lo - o[ax] : o[ax] - hi; if (g > -1e-9) m = Math.min(m, g); else if (o[ax] > lo && o[ax] < hi) m = 0; } } return m; };
      clear = Math.min(clear, dist(1) + dist(-1));
      height = Math.min(height, t ? 9 : ray(obstacles, o, 1, 1)[0]?.[0] + y);
    }
    return { id: d.id, name: d.name, clear: Math.min(clear, alongX ? c - a : e - b), height };
  });
  const walk = slice(1.0), low = slice(0.2), wide = new Uint8Array(walk.length), R = Math.round(0.25 / step);
  for (let q = 0; q < walk.length; q++) if (low[q]) walk[q] = 1;
  blocks.forEach(b => stamp(walk, b)); stamp(walk, plan.railing.box); plan.furniture.filter(f => !f.flat).forEach(f => stamp(walk, f.box)); plan.mandir.boxes.forEach(b => stamp(walk, b));
  for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) if (walk[i * nz + k]) for (let a = -R; a <= R; a++) for (let b = -R; b <= R; b++) if (a * a + b * b < R * R && i + a >= 0 && k + b >= 0 && i + a < nx && k + b < nz) wide[(i + a) * nz + k + b] = 1;
  const from = flood(wide, ...mid(plan.rooms.find(r => r.id === 'foyer')));
  const cutOff = plan.rooms.filter(r => { for (let x = r.box[0] + .03; x < r.box[2]; x += .05) for (let z = r.box[1] + .03; z < r.box[3]; z += .05) if (from[cell([x, z])] && !plan.rooms.some(q => q !== r && x > q.box[0] && x < q.box[2] && z > q.box[1] && z < q.box[3])) return false; return true; }).map(r => r.name);

  // Room sizes, measured inside the mesh. Open sides are measured to the plan line.
  const rooms = plan.rooms.map(r => {
    const [x, z] = mid(r), y = 2.6, half = [(r.box[2] - r.box[0]) / 2, (r.box[3] - r.box[1]) / 2];
    const size = [[0, half[0]], [2, half[1]]].map(([ax, h]) => [1, -1].reduce((s, d) => { const g = ray(T.walls, [x + .0017, y, z + .0013], ax, d)[0]?.[0] ?? 99; return s + (Math.abs(g - h) < 0.02 ? g : h); }, 0));
    return { id: r.id, name: r.name, size, printed: r.printed, diff: Math.max(Math.abs(size[0] - r.printed[0]), Math.abs(size[1] - r.printed[1])) };
  });
  return { skins, leaks, seat, doors, cutOff, rooms,
    gapsOk: !leaks.length && !seat.length && skins.every(s => !s.open), facesOk: skins.every(s => !s.flipped && s.volume > 0), doorsOk: !cutOff.length && doors.every(d => d.clear > 0.6 && d.height >= 2.0) };
}
