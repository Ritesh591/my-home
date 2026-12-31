// Turns the plan file into solid geometry. No sizes live here.
import * as THREE from 'three';
import { Bag, softSolid } from './shapes.js';
import { furnish } from './furnish.js';

const uniq = a => [...new Set(a.map(v => Math.round(v * 1e4) / 1e4))].sort((p, q) => p - q);

// Joins boxes [x0,y0,z0,x1,y1,z1] into one solid, cuts others out, and keeps only the outer skin.
// Overlapping walls merge, so corners have no gap, no doubled face and no hidden face.
export function solid(add, cut = []) {
  const all = [...add, ...cut];
  const X = uniq(all.flatMap(b => [b[0], b[3]])), Y = uniq(all.flatMap(b => [b[1], b[4]])), Z = uniq(all.flatMap(b => [b[2], b[5]]));
  const nx = X.length - 1, ny = Y.length - 1, nz = Z.length - 1;
  const full = new Uint8Array(nx * ny * nz), at = (i, j, k) => (i * ny + j) * nz + k;
  const mark = (b, v) => {
    for (let i = 0; i < nx; i++) { const x = (X[i] + X[i + 1]) / 2; if (x < b[0] || x > b[3]) continue;
      for (let j = 0; j < ny; j++) { const y = (Y[j] + Y[j + 1]) / 2; if (y < b[1] || y > b[4]) continue;
        for (let k = 0; k < nz; k++) { const z = (Z[k] + Z[k + 1]) / 2; if (z > b[2] && z < b[5]) full[at(i, j, k)] = v; } } }
  };
  add.forEach(b => mark(b, 1)); cut.forEach(b => mark(b, 0));
  const has = (i, j, k) => i >= 0 && j >= 0 && k >= 0 && i < nx && j < ny && k < nz && full[at(i, j, k)] === 1;
  const P = [], N = [], U = [], I = [];
  const quad = (n, ...c) => {
    const s = P.length / 3;
    for (const [x, y, z] of c) { P.push(x, y, z); N.push(...n); U.push(...(n[1] ? [x, z] : n[0] ? [z, y] : [x, y])); }
    I.push(s, s + 1, s + 2, s, s + 2, s + 3);
  };
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) for (let k = 0; k < nz; k++) {
    if (!has(i, j, k)) continue;
    const a = X[i], A = X[i + 1], b = Y[j], B = Y[j + 1], c = Z[k], C = Z[k + 1];
    if (!has(i + 1, j, k)) quad([1, 0, 0], [A, b, C], [A, b, c], [A, B, c], [A, B, C]);
    if (!has(i - 1, j, k)) quad([-1, 0, 0], [a, b, c], [a, b, C], [a, B, C], [a, B, c]);
    if (!has(i, j + 1, k)) quad([0, 1, 0], [a, B, C], [A, B, C], [A, B, c], [a, B, c]);
    if (!has(i, j - 1, k)) quad([0, -1, 0], [a, b, c], [A, b, c], [A, b, C], [a, b, C]);
    if (!has(i, j, k + 1)) quad([0, 0, 1], [a, b, C], [A, b, C], [A, B, C], [a, B, C]);
    if (!has(i, j, k - 1)) quad([0, 0, -1], [A, b, c], [a, b, c], [a, B, c], [A, B, c]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  g.setIndex(I);
  return g;
}

const up = (b, y0, y1) => [b[0], y0, b[1], b[2], y1, b[3]];
export const wallHeight = (plan, w) => plan.heights[w.h ?? 'ceiling'];

// Where each door leaf stands when open, as boxes.
export function leaves(plan) {
  const H = plan.heights, T = 0.04, G = 0.005, out = [];
  for (const d of plan.doors) {
    const [x0, z0, x1, z1] = d.box, w = Math.max(x1 - x0, z1 - z0);
    if (d.sliding) {
      const half = w / 2, mid = (z0 + z1) / 2, a = d.side === 'left' ? x0 + half - 0.04 : x0 + G, b = a + half + 0.04 - G;
      out.push({ id: d.id, glass: true, box: [a, G, mid - T - G, b, H.slidingDoor - G, mid - G] });
      out.push({ id: d.id, glass: true, box: [a, G, mid + G, b, H.slidingDoor - G, mid + T + G] });
      continue;
    }
    const [hx, hz] = d.hinge, L = w - 2 * G, along = d.open[0] === '+' ? [G, L] : [-L, -G];
    if (d.open[1] === 'x') { const s = hz > (z0 + z1) / 2 ? -1 : 1, p = [hz + s * G, hz + s * (G + T)].sort((a, b) => a - b);
      out.push({ id: d.id, box: [hx + along[0], G, p[0], hx + along[1], H.door - G, p[1]] }); }
    else { const s = hx > (x0 + x1) / 2 ? -1 : 1, p = [hx + s * G, hx + s * (G + T)].sort((a, b) => a - b);
      out.push({ id: d.id, box: [p[0], G, hz + along[0], p[1], H.door - G, hz + along[1]] }); }
  }
  return out;
}

export function panes(plan) {
  const H = plan.heights, t = 0.012;
  const list = plan.windows.filter(w => !w.fan).map(w => {
    const [x0, z0, x1, z1] = w.box, mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, y0 = H[w.sill], y1 = H[w.head];
    return { id: w.id, box: x1 - x0 > z1 - z0 ? [x0, y0, mz - t, x1, y1, mz + t] : [mx - t, y0, z0, mx + t, y1, z1] };
  });
  list.push({ id: plan.railing.id, box: up(plan.railing.box, 0, H.railing) });
  return list;
}

// Each step of each flight: its box and the height you stand at.
export function treads(plan) {
  return plan.stairs.flatMap(f => Array.from({ length: f.steps }, (_, i) => {
    const [x0, z0, x1, z1] = f.box, n = f.steps, k = f.up[0] === '+' ? i : n - 1 - i, dx = (x1 - x0) / n, dz = (z1 - z0) / n;
    return { box: f.up[1] === 'x' ? [x0 + k * dx, z0, x0 + (k + 1) * dx, z1] : [x0, z0 + k * dz, x1, z0 + (k + 1) * dz], y: f.from + (f.to - f.from) * (i + 1) / n };
  }));
}

// How a door moves. t runs from 0 (shut) to 1 (open).
// Hinged: the leaf lies along a, and its thickness along b, both turning about the hinge corner.
export const LEAF = { T: 0.04, G: 0.005 };
export function doorRig(d) {
  const [x0, z0, x1, z1] = d.box, w = Math.max(x1 - x0, z1 - z0), { T, G } = LEAF;
  if (d.sliding) {
    const half = w / 2, mid = (z0 + z1) / 2, width = half + 0.04 - G, left = d.side === 'left';
    const opened = left ? x0 + half - 0.04 : x0 + G, shut = left ? x0 + G : x0 + half - 0.04;
    return { sliding: true, width, fixed: [opened, mid - T - G, opened + width, mid - G], x: t => shut + (opened - shut) * t, z: [mid + G, mid + T + G],
      pass: left ? [x0, z0, x0 + half, z1] : [x0 + half, z0, x1, z1] };
  }
  const [hx, hz] = d.hinge, s = d.open[0] === '+' ? 1 : -1, dir = d.open[1] === 'x' ? [s, 0] : [0, s];
  const n = d.open[1] === 'x' ? [0, hz > (z0 + z1) / 2 ? -1 : 1] : [hx > (x0 + x1) / 2 ? -1 : 1, 0], L = w - 2 * G;
  return { hinge: [hx, hz], dir, n, L, pass: d.box, axes: t => { const q = t * Math.PI / 2, c = Math.cos(q), e = Math.sin(q);
    return { a: [c * n[0] + e * dir[0], c * n[1] + e * dir[1]], b: [e * n[0] - c * dir[0], e * n[1] - c * dir[1]] }; } };
}

export function solids(plan) {
  const H = plan.heights;
  const cuts = [
    ...plan.doors.map(d => up(d.box, 0, d.sliding ? H.slidingDoor : H.door)),
    ...plan.windows.map(w => up(w.box, H[w.sill], H[w.head])),
  ];
  return {
    floor: solid([...plan.slab.map(b => up(b, -H.slab, 0)), ...treads(plan).map(s => up(s.box, 0, s.y))]),
    walls: solid(plan.walls.map(w => up(w.box, 0, wallHeight(plan, w))), cuts),
    ceiling: solid(plan.roof.map(b => up(b, H.ceiling, H.ceiling + H.slab))),
  };
}

// The visible home. Wall, floor and ceiling skins are the same solids with their outward edges rounded.
export function buildHome(plan, M) {
  const H = plan.heights, home = new THREE.Group(), parts = {}, add = (geo, mat, name, cast = true) => { const m = new THREE.Mesh(geo, (M.leaf?.[name]?.[mat]) ?? M[mat]); m.name = name; m.userData.mat = mat; m.castShadow = cast && mat !== 'glass'; m.receiveShadow = mat !== 'glass'; home.add(m); return m; };
  const shell = (boxes, cuts, o) => { const bag = new Bag(); softSolid(bag, boxes, cuts, o); return Object.entries(bag.geometries()).map(([mat, g]) => add(g, mat, o.name)); };
  const inBox = (b, x, z) => x > b[0] && x < b[2] && z > b[1] && z < b[3], roomAt = (x, z) => plan.rooms.find(r => inBox(r.box, x, z))?.id ?? '';
  const stoneAt = (x, z) => { const f = plan.flooring.areas.find(f => inBox(f.area, x, z)); return f ? 'stone ' + f.id : 'threshold'; };
  const wet = id => /^toilet|^wash/.test(id);
  const cuts = [...plan.doors.map(d => up(d.box, 0, d.sliding ? H.slidingDoor : H.door)), ...plan.windows.map(w => up(w.box, H[w.sill], H[w.head]))];
  parts.walls = shell(plan.walls.map(w => up(w.box, 0, wallHeight(plan, w))), cuts, { name: 'walls', r: .006, flat: [0, H.ceiling], split: plan.rooms.map(r => r.box), pick: ([x, y, z], n) => wet(roomAt(x + n[0] * .03, z + n[2] * .03)) ? 'bath' : 'paint' });
  parts.floor = shell([...plan.slab.map(b => up(b, -H.slab, 0)), ...treads(plan).map(s => up(s.box, 0, s.y))], [], { name: 'floor', r: .004, flat: [], split: [...[...plan.rooms, ...plan.doors, ...plan.outside].map(r => r.box), ...plan.flooring.areas.map(f => f.area)], pick: ([x, y, z], n) => {
    if (n[1] < .5) return 'paint'; const id = roomAt(x, z), out = plan.outside.find(o => inBox(o.box, x, z)); return wet(id) ? 'bath' : /balcony/.test(id) ? 'teak' : out ? (out.name === 'Planter' ? 'soil' : 'paint') : plan.doors.some(d => inBox(d.box, x, z)) ? 'threshold' : stoneAt(x, z); } });
  parts.ceiling = shell(plan.roof.map(b => up(b, H.ceiling, H.ceiling + H.slab)), [], { name: 'ceiling', r: .004, flat: [H.ceiling], pick: () => 'paint' });

  const { T, G } = LEAF;
  parts.doors = plan.doors.map(d => {
    const rig = doorRig(d), door = { id: d.id, meshes: [] }, tell = t => { for (const m of door.meshes) if (m.material.userData?.pose) m.material.userData.pose.value = t; }, make = fill => { const bag = new Bag(); fill(bag); const g = new THREE.Group(); for (const [mat, geo] of Object.entries(bag.geometries())) { const m = add(geo, mat, d.id); g.add(m); m.userData.door = d.id; door.meshes.push(m); } home.add(g); return g; };
    if (rig.sliding) {
      const h = H.slidingDoor - G, panel = (x0, z0, z1) => b => { const x1 = x0 + rig.width, f = .045, z = (z0 + z1) / 2;
        b.box('black', x0, G, z0, x0 + f, h, z1, .003, { grain: 'y' }); b.box('black', x1 - f, G, z0, x1, h, z1, .003, { grain: 'y' }); b.box('black', x0 + f, G, z0, x1 - f, G + .06, z1, .003); b.box('black', x0 + f, h - f, z0, x1 - f, h, z1, .003);
        b.box('glass', x0 + f - .005, G + .055, z - .004, x1 - f + .005, h - f + .005, z + .004, .001); };
      make(panel(rig.fixed[0], rig.fixed[1], rig.fixed[3])); const g = make(b => { panel(0, ...rig.z)(b); const hx = d.side === 'left' ? rig.width - .0225 : .0225; b.rod('steel', [hx, .9, rig.z[1] + .012], [hx, 1.2, rig.z[1] + .012], .006); });
      door.set = t => { g.position.x = rig.x(t); tell(t); };
    } else {
      const { a, b } = rig.axes(0), k = -a[1] * b[0] + a[0] * b[1], z = k > 0 ? [G, G + T] : [-G - T, -G], L = rig.L;
      const g = make(q => {
        q.box('walnut', G, G, z[0], L, H.door - G, z[1], .003, { grain: 'y' });
        for (const [s, f] of [[-1, z[0]], [1, z[1]]]) { q.rod('steel', [L - .06, 1, f - s * .002], [L - .06, 1, f + s * .045], .009); q.rod('steel', [L - .055, 1, f + s * .042], [L - .185, 1, f + s * .042], .009); q.at.makeRotationX(Math.PI / 2 * s).setPosition(L - .06, 1, f); q.disc('steel', 0, 0, .006, 0, .026, .002); q.at.identity(); }
      });
      g.position.set(rig.hinge[0], 0, rig.hinge[1]); door.set = t => { const { a } = rig.axes(t); g.rotation.y = Math.atan2(-a[1], a[0]); tell(t); };
    }
    door.set(0); return door;
  });

  // Frames, panes, railing and furniture never move, so they are gathered by material.
  const bag = new Bag();
  for (const w of plan.windows) {
    const [x0, z0, x1, z1] = w.box, alongX = x1 - x0 > z1 - z0, len = alongX ? x1 - x0 : z1 - z0, y0 = H[w.sill], y1 = H[w.head], f = .045, d = .03;
    bag.at.makeRotationY(alongX ? 0 : Math.PI / 2).setPosition((x0 + x1) / 2, 0, (z0 + z1) / 2); const l = len / 2, bar = (a, b, c, e) => bag.box('black', a, b, -d, c, e, d, .003, { grain: c - a > e - b ? 'x' : 'y' });
    bar(-l, y0, -l + f, y1); bar(l - f, y0, l, y1); bar(-l + f, y0, l - f, y0 + f); bar(-l + f, y1 - f, l - f, y1);
    if (w.fan) { bag.at.multiply(new THREE.Matrix4().makeTranslation(0, (y0 + y1) / 2, 0)); for (let i = 0; i < 4; i++) bag.box('black', -.1, -.1 + i * .06, -.012, .1, -.07 + i * .06, -.004, .002); continue; }
    if (len > 1.2) bar(-f / 2, y0 + f, f / 2, y1 - f);
    bag.box('glass', -l + f, y0 + f, -.004, l - f, y1 - f, .004, .001);
    bag.box('marble', -l - .0, y0 - .001, .05, l, y0 + .012, .125, .004);
  }
  bag.at.identity();
  for (const d of plan.doors) if (d.sliding) { const [x0, z0, x1, z1] = d.box, m = (z0 + z1) / 2; bag.box('black', x0, H.slidingDoor - .004, m - .055, x1, H.slidingDoor + .012, m + .055, .003); bag.box('black', x0, -.004, m - .055, x1, .003, m + .055, .002); }
  { const [x0, z0, x1, z1] = plan.railing.box, n = 4, w = (x1 - x0) / n; bag.box('black', x0, 0, z0 - .015, x1, .09, z1 + .015, .004); bag.box('black', x0, H.railing - .03, z0 - .002, x1, H.railing, z1 + .002, .005);
    for (let i = 0; i < n; i++) bag.box('glass', x0 + i * w + .006, .08, (z0 + z1) / 2 - .006, x0 + (i + 1) * w - .006, H.railing - .025, (z0 + z1) / 2 + .006, .002); }
  furnish(bag, plan);
  parts.things = Object.entries(bag.geometries()).map(([mat, g]) => add(g, mat, 'things ' + mat));
  return { home, parts };
}

// The city around the home, laid out block by block from plan.city. Few draw calls: each kind of thing is one shape repeated.
export function buildCity(plan, O, small) {
  const { storey: FH, turn, block: [bx, bz, street], reach, seed } = plan.city, city = new THREE.Group(), B = plan.slab.reduce((a, b) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])]);
  city.position.set((B[0] + B[2]) / 2, -FH * plan.floor, (B[1] + B[3]) / 2); city.rotation.y = turn * Math.PI / 180;
  let s = seed; const R = () => (s = s * 16807 % 2147483647) / 2147483647, pick = a => a[Math.floor(R() * a.length)], C = c => new THREE.Color(c), Y = new THREE.Vector3(0, 1, 0);
  const PAINT = ['#ece2cd', '#e6d8bd', '#efe9dc', '#d9c6a4', '#e2c9ab', '#d8b59a', '#d9d3c6', '#c9b697', '#e8d6c3', '#c7a386', '#dcdcd4', '#cfc3ad'].map(C), WHITE = C('#e9e5da'), GREEN = ['#66803a', '#59743a', '#7a8c42', '#4e6a36', '#84914c'].map(C);
  const boxes = [], tanks = [], balls = [[], []];
  const box = (x, y, z, w, h, d, a, tint, kind = 0, tilt = 0) => boxes.push({ m: new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt, a, 0, 'YXZ')), new THREE.Vector3(w, h, d)), size: [w, h, d], look: [R(), kind], tint });
  const tree = (x, z, h, w, near) => balls[near ? 0 : 1].push({ m: new THREE.Matrix4().compose(new THREE.Vector3(x, h * .6, z), new THREE.Quaternion().setFromAxisAngle(Y, R() * 6), new THREE.Vector3(w / 2, h * .42, w / 2 * (.85 + R() * .3))), tint: pick(GREEN) });
  const house = (x, z, w, d, floors, a) => {
    const far = Math.hypot(x, z), h = floors * FH + 1, tint = pick(PAINT), c = Math.cos(a), e = Math.sin(a), at = (u, v) => [x + u * c + v * e, z - u * e + v * c], put = (u, v, y, ww, hh, dd, t, tilt) => { const [p, q] = at(u, v); box(p, y, q, ww, hh, dd, a, t, 0, tilt); };
    box(x, 0, z, w, floors > 0 ? h : 3, d, a, tint, 1); if (far > 420) return;
    const hu = (R() - .5) * w * .5, hv = (R() - .5) * d * .4; put(hu, hv, h, 3.6, 2.5, 4.4, tint); put(hu, hv, h + 2.5, 2.6, 1.5, 2.6, WHITE); // stair head and water tank
    if (far > 230) return;
    for (const k of [-1, 1]) { put(0, k * (d / 2 - .1), h, w, .9, .2, tint); put(k * (w / 2 - .1), 0, h, .2, .9, d - .4, tint); }
    for (let i = 0, n = 1 + R() * 4 | 0; i < n; i++) { const [p, q] = at((R() - .5) * (w - 4), (R() - .5) * (d - 4)); tanks.push({ m: new THREE.Matrix4().makeScale(.62, 1.5, .62).setPosition(p, h, q), size: [1, 1.5, 1], look: [R(), 0], tint: C(R() < .7 ? '#2b2c2d' : '#e4e2da') }); }
    if (R() < .4) for (let i = 0; i < 3; i++) put(-w * .28 + i * 2.3, -d * .25, h + .7, 2.1, .07, 3.4, C('#27364f'), -.35); // rooftop solar
    if (far > 150) return;
    // Balconies on the two sides that face the home
    const L = Math.atan2(-x, -z) - a; for (const [len, dep, u, v, turnBy] of [[w, d, 0, Math.sign(Math.cos(L)), 0], [d, w, Math.sign(Math.sin(L)), 0, 1]]) { const n = Math.max(2, Math.floor(len / 3.4 + .5)), bw = len / n, skip = R() * 3 | 0; for (let i = 0; i < n; i++) if ((i + skip) % 3) for (let f = 1; f < floors; f++) { const along = -len / 2 + (i + .5) * bw, off = dep / 2 + .55; put(turnBy ? u * off : along, turnBy ? along : v * off, f * FH - .12, turnBy ? 1.1 : bw - .5, 1.05, turnBy ? bw - .5 : 1.1, f % 2 ? WHITE : tint); } }
  };
  const px = bx + street, pz = bz + street, ni = Math.ceil(reach / px), nj = Math.ceil(reach / pz);
  for (let i = -ni; i <= ni; i++) for (let j = -nj; j <= nj; j++) {
    const ox = i * px, oz = j * pz, far = Math.hypot(ox, oz); if (far > (j > 0 ? reach * .6 : reach) || (!i && !j)) continue;
    const park = R() < .09 || (i === 1 && j === -2), rise = Math.sin(i * .9 + 2) + Math.sin(j * 1.3 + i * .5), near = far < 330;
    if (park) { for (let k = 0; k < (near ? 26 : 9); k++) tree(ox + (R() - .5) * (bx - 6), oz + (R() - .5) * (bz - 6), 7 + R() * 6, 6 + R() * 5, near); continue; }
    const nx = R() < .4 ? 2 : 3, w = bx / nx, tall = far > 170 && R() < (rise > .6 ? .5 : .1);
    for (let a = 0; a < nx; a++) for (let b = 0; b < 2; b++) { if (R() < .07) { tree(ox - bx / 2 + (a + .5) * w, oz + (b - .5) * bz / 2, 9, 9, near); continue; }
      const floors = tall ? 9 + R() * 6 | 0 : far < 90 ? 3 + R() * 2 | 0 : 3 + R() * 5 | 0;
      house(ox - bx / 2 + (a + .5) * w, oz + (b - .5) * bz / 2, w - 4 - R() * 3.5, bz / 2 - 4 - R() * 3, floors, (R() - .5) * .06); }
    const n = small ? 5 : 9; for (let k = 0; k < (near ? n : far < 560 ? 3 : 0); k++) { const side = R() < .5 ? -1 : 1; if (R() < .6) tree(ox + (R() - .5) * bx, oz + side * (bz / 2 - .8), 5 + R() * 5, 4 + R() * 4, near); else tree(ox + side * (bx / 2 - .8), oz + (R() - .5) * bz, 5 + R() * 5, 4 + R() * 4, near); }
  }
  // The garden below the balcony: a compound wall and big trees made of leaves
  for (const k of [-1, 1]) { box(0, 0, k * (bz / 2 - .2), bx, 1.7, .22, 0, WHITE); box(k * (bx / 2 - .2), 0, 0, .22, 1.7, bz - .8, 0, WHITE); }
  const tufts = [], trunks = C('#6d5a47');
  for (const [x, z, h, w] of [[-7, -15.5, 9.5, 8], [3, -19.5, 8, 7], [12, -14.5, 10.5, 8.5], [-19, -17, 11.5, 10], [22.5, -19, 9, 8], [-27.5, -9, 10, 8], [26.5, -7, 12, 9.5], [-26, 8, 11, 9], [26, 9, 10, 9], [-14, 18, 10, 9], [2, 19, 9, 8], [17, 18.5, 11, 9]]) {
    box(x, 0, z, .34, h * .5, .34, R(), trunks); const base = pick(GREEN), n = 5;
    for (let k = 0; k < n; k++) { const a = k / (n - 1) * 6.283, o = k === n - 1 ? 0 : w * .24, cx = x + Math.cos(a) * o, cz = z + Math.sin(a) * o, cy = h * (k === n - 1 ? .72 : .54 + R() * .1), rx = w * .29, ry = h * .24;
      balls[0].push({ m: new THREE.Matrix4().makeScale(rx * .82, ry * .82, rx * .82).setPosition(cx, cy, cz), tint: base.clone().multiplyScalar(.6) });
      for (let t = 0; t < (small ? 110 : 210); t++) { const u = R() * 1.75 - .75, b = R() * 6.283, r = Math.sqrt(1 - u * u), k2 = .82 + R() * .25, out = [Math.cos(b) * r, u, Math.sin(b) * r]; tufts.push({ m: new THREE.Matrix4().compose(new THREE.Vector3(cx + out[0] * rx * k2, cy + out[1] * ry * k2, cz + out[2] * rx * k2), new THREE.Quaternion().setFromEuler(new THREE.Euler(R() * 6, R() * 6, R() * 6)), new THREE.Vector3(1, 1, 1).multiplyScalar(.75 + R() * .5)), out, tint: base.clone().multiplyScalar((.75 + R() * .5) * (.55 + .5 * k2)) }); } }
  }
  const lay = (geo, mat, list, order = 0, extra = true) => { const mesh = new THREE.InstancedMesh(geo.clone(), mat, list.length); list.forEach((q, i) => mesh.setMatrixAt(i, q.m)); for (const [name, key, n] of extra ? [['aTint', 'tint', 3], ['aSize', 'size', 3], ['aLook', 'look', 2], ['aOut', 'out', 3]] : []) if (list[0][key]) mesh.geometry.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap(q => key === 'tint' ? [q.tint.r, q.tint.g, q.tint.b] : q[key])), n)); mesh.frustumCulled = false; mesh.renderOrder = order; city.add(mesh); return mesh; };
  const cube = new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0), tube = new THREE.CylinderGeometry(1, 1, 1, 12).translate(0, .5, 0), ball = new THREE.IcosahedronGeometry(1, small ? 3 : 5), lump = new THREE.IcosahedronGeometry(1, 1);
  const twig = new THREE.BufferGeometry(), P = [], U = []; for (let i = 0; i < 7; i++) { const o = new THREE.Vector3(R() - .5, R() - .5, R() - .5).multiplyScalar(.75), l = new THREE.Vector3(R() - .5, R() - .5, R() - .5).normalize(), v = new THREE.Vector3(R() - .5, R() - .5, R() - .5).cross(l).normalize().multiplyScalar(.09), g = R(), p = [o, o.clone().addScaledVector(l, .16).add(v), o.clone().addScaledVector(l, .36), o.clone().addScaledVector(l, .16).sub(v)]; for (const k of [0, 1, 2, 0, 2, 3]) { P.push(p[k].x, p[k].y, p[k].z); U.push(g, 0); } }
  twig.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); twig.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  // Sky, ground and shadows go down first; everything else stands on top of them.
  const sky = new THREE.Mesh(new THREE.SphereGeometry(100, 32, 16), O.sky); sky.frustumCulled = false; sky.renderOrder = -5; city.add(sky);
  const land = new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000).rotateX(-Math.PI / 2), O.ground); land.renderOrder = -4; land.frustumCulled = false; city.add(land);
  const close = q => Math.hypot(q.m.elements[12], q.m.elements[14]) < 330 && q.m.elements[13] < 9; lay(cube, O.shadow, boxes.filter(close), -3, false); lay(lump, O.shadow, balls[0], -3, false);
  lay(cube, O.block, boxes); lay(tube, O.block, tanks); const by = q => Math.hypot(q.m.elements[12], q.m.elements[14]) < 110; lay(ball, O.crown, balls[0].filter(by)); lay(lump, O.crown, [...balls[0].filter(q => !by(q)), ...balls[1]]); lay(twig, O.tuft, tufts).userData.plain = true; // left out of the floor's reflection
  city.name = 'city'; return city;
}
