// What opens: every drawer, cupboard door, wardrobe door and fridge door, worked out from the furniture in plan.js.
// No drawing here. walk.js uses it to keep the body clear of them, and open.js to draw them.
export const TURN = { '+z': 0, '+x': 90, '-z': 180, '-x': -90 };
const DEG = Math.PI / 180, WIDE = 88; // how far a door swings when nothing is in its way, in degrees

// Each maker lists the fronts of one piece in its own axes (x left to right, y up, front towards +z, origin in the middle of its footprint).
// front: [x0, y0, x1, y1], z its outer face, T how thick. cell: the space behind it. hinge: -1 on its left, 1 on its right, 0 for a drawer that slides out by pull.
const make = {
  wardrobe(W, D) { const x = W / 2, z = D / 2, n = Math.round(W / .6), w = W / n; return Array.from({ length: n }, (_, i) => { const a = -x + i * w; return { name: 'wardrobe', mat: 'walnut', front: [a + .0015, .085, a + w - .0015, 2.396], z, T: .02, hinge: i % 2 ? 1 : -1, cell: [a, .08, -z, a + w, 2.4, z - .022] }; }); },
  nightstand(W, D) { const x = W / 2, z = D / 2; return [[.15, .32, .14, .321], [.324, .49, .321, .5]].map(([p, q, a, b]) => ({ name: 'drawer', mat: 'walnut', front: [-x + .003, p, x - .003, q], z, T: .018, hinge: 0, pull: .28, cell: [-x, a, -z, x, b, z - .018] })); },
  tvunit(W, D) { const x = W / 2, z = D / 2, n = 3, w = W / n; return Array.from({ length: n }, (_, i) => ({ name: 'drawer', mat: 'walnut', front: [-x + i * w + .003, .19, -x + (i + 1) * w - .003, .49], z, T: .02, hinge: 0, pull: .27, cell: [-x + i * w, .18, -z, -x + (i + 1) * w, .5, z - .02] })); },
  kitchen(W, D, f, cx) {
    const x = W / 2, z = D / 2, n = 5, w = W / n, out = [];
    for (let i = 0; i < n; i++) { const a = -x + i * w, m = a + w / 2;
      if (i === 1 || i === 3) for (const [p, q, r, s] of [[.105, .35, .1, .352], [.354, .6, .352, .602], [.604, .85, .602, .86]]) out.push({ name: 'drawer', mat: 'cabinet', front: [a + .002, p, a + w - .002, q], z: z - .025, T: .02, hinge: 0, pull: .4, cell: [a, r, -z, a + w, s, z - .045] });
      else for (const [p, q, h] of [[a + .002, m - .0015, -1], [m + .0015, a + w - .002, 1]]) out.push({ name: 'cupboard', mat: 'cabinet', front: [p, .105, q, .85], z: z - .025, T: .02, hinge: h, cell: [h < 0 ? a : m, .1, -z, h < 0 ? m : a + w, .86, z - .045] }); }
    const hob = f.hob.map(v => cx - v).sort((p, q) => p - q), d = -z + .34; // wall cupboards, with a gap for the hood
    for (const [a, c] of [[-x + .005, hob[0] - .06], [hob[1] + .06, x - .005]]) { const m = Math.max(1, Math.round((c - a) / .48)), w = (c - a) / m; for (let i = 0; i < m; i++) out.push({ name: 'cupboard', high: true, mat: 'cabinet', front: [a + i * w + .0015, 1.5, a + (i + 1) * w - .0015, 2.2], z: d, T: .02, hinge: i % 2 ? 1 : -1, cell: [a + i * w, 1.5, -z, a + (i + 1) * w, 2.2, d - .02] }); }
    return out;
  },
  larder(W, D) { const x = W / 2, z = D / 2, n = Math.max(1, Math.round(W / .47)), w = W / n; return Array.from({ length: n }, (_, i) => { const a = -x + i * w; return { name: 'cupboard', mat: 'cabinet', front: [a + .002, .105, a + w - .002, .85], z: z - .02, T: .02, hinge: i % 2 ? 1 : -1, cell: [a, .1, -z, a + w, .86, z - .04] }; }); },
  fridge(W, D) { const x = W / 2, z = D / 2; return [['freezer', .04, .7, .02, .703], ['fridge', .706, 1.8, .703, 1.788]].map(([name, p, q, a, b]) => ({ name, mat: 'steel', front: [-x, p, x, q], z: z - .003, T: .055, hinge: 1, wide: 104, cell: [-x + .012, a, -z + .01, x - .012, b, z - .06] })); },
  basin(W, D) { const x = W / 2, z = D / 2; return [{ name: 'drawer', mat: 'walnut', front: [-x + .013, .455, x - .013, .775], z: z - .002, T: .018, hinge: 0, pull: .28, cell: [-x + .01, .45, -z, x - .01, .78, z - .02] }]; },
};
// How high each kind of piece stands, for what may hit it
const HIGH = { sofa: .85, armchair: .85, coffeetable: .45, sidetable: .9, tvunit: .5, table: .78, chair: .86, fridge: 1.8, kitchen: .99, larder: .9, washer: .86, bed: .95, nightstand: .6, wardrobe: 2.4, wc: .81, basin: .95 };

// The part of a front that stands out at t (0 shut, 1 open), seen from above: { o: corner, a, b: unit axes, w, h: lengths }
export function shape(r, t) {
  const at = (x, z) => [r.c[0] + x * r.ax[0] + z * r.az[0], r.c[1] + x * r.ax[1] + z * r.az[1]], dir = (x, z) => [x * r.ax[0] + z * r.az[0], x * r.ax[1] + z * r.az[1]], [x0, , x1] = r.front;
  if (!r.hinge) return { o: at(x0, r.z - r.T), a: dir(1, 0), b: dir(0, 1), w: x1 - x0, h: r.T + r.pull * t };
  const q = r.wide * DEG * t, s = -r.hinge, c = Math.cos(q), e = Math.sin(q); return { o: at(s > 0 ? x0 : x1, r.z), a: dir(s * c, e), b: dir(s * e, -c), w: x1 - x0, h: r.T };
}
const corners = (s, k = 0) => [[k, k], [s.w - k, k], [s.w - k, s.h - k], [k, s.h - k]].map(([u, v]) => [s.o[0] + s.a[0] * u + s.b[0] * v, s.o[1] + s.a[1] * u + s.b[1] * v]);
const flat = b => ({ o: [b[0], b[1]], a: [1, 0], b: [0, 1], w: b[2] - b[0], h: b[3] - b[1] });
// Do two such shapes overlap by more than a hair?
export function meet(p, q, k = .004) { const P = corners(p, k), Q = corners(q, k); return [p.a, p.b, q.a, q.b].every(n => { const f = c => c.map(v => v[0] * n[0] + v[1] * n[1]), a = f(P), b = f(Q); return Math.max(...a) > Math.min(...b) && Math.max(...b) > Math.min(...a); }); }
// From a point to such a shape: [distance, direction away from it]
export function gap(s, x, z) { const ux = x - s.o[0], uz = z - s.o[1], u = ux * s.a[0] + uz * s.a[1], v = ux * s.b[0] + uz * s.b[1], du = u - Math.min(s.w, Math.max(0, u)), dv = v - Math.min(s.h, Math.max(0, v)); return [Math.hypot(du, dv), du * s.a[0] + dv * s.b[0], du * s.a[1] + dv * s.b[1]]; }

// All fronts of the home. wide and pull are cut back where a bed or wall is in the way; a front that could hardly move stays fixed.
// clash: fronts and room doors that cannot stand open together with this one.
export function openings(plan, doors = []) {
  const list = [];
  for (const f of plan.furniture) {
    if (!make[f.type]) continue; const [x0, z0, x1, z1] = f.box, side = /x/.test(f.face), W = side ? z1 - z0 : x1 - x0, D = side ? x1 - x0 : z1 - z0, c = [(x0 + x1) / 2, (z0 + z1) / 2], q = TURN[f.face] * DEG, k = v => Math.round(v);
    make[f.type](W, D, f, c[0]).forEach((r, i) => list.push({ wide: WIDE, ...r, id: f.id + '-' + i, no: i, of: f.id, type: f.type, c, ax: [k(Math.cos(q)), k(-Math.sin(q))], az: [k(Math.sin(q)), k(Math.cos(q))], clash: [], t: 0, want: 0 }));
  }
  const cross = (p, q) => Math.min(p[1], q[1]) - Math.max(p[0], q[0]) > .005, span = r => [r.front[1], r.front[3]];
  for (const r of list) {
    const near = [...plan.walls.map(w => flat(w.box)), ...plan.furniture.filter(f => f.id !== r.of && !f.flat && cross(span(r), [0, HIGH[f.type] ?? 1])).map(f => flat(f.box))], n = r.hinge ? r.wide : Math.round(r.pull * 100); let k = 1;
    while (k <= n && !near.some(s => meet(shape(r, k / n), s))) k++;
    if (r.hinge) { r.wide = k > n ? r.wide : Math.max(0, k - 5); r.fixed = r.wide < 40; } else { r.pull = k > n ? r.pull : Math.max(0, k / 100 - .02); r.fixed = r.pull < .12; }
  }
  const steps = [.15, .3, .45, .6, .75, .9, 1], free = list.filter(r => !r.fixed), any = (a, b) => steps.some(p => a(p).some(s => steps.some(q => b(q).some(o => meet(s, o)))));
  free.forEach((r, i) => free.slice(i + 1).forEach(o => { // drawers of one stack open one at a time, or the upper one would hide the lower
    const stack = r.of === o.of && !r.hinge && !o.hinge && cross([r.front[0], r.front[2]], [o.front[0], o.front[2]]); if (stack || (cross(span(r), span(o)) && Math.hypot(r.c[0] - o.c[0], r.c[1] - o.c[1]) < 3 && any(t => [shape(r, t)], t => [shape(o, t)]))) { r.clash.push(o.id); o.clash.push(r.id); } }));
  for (const d of doors) for (const r of free) if (r.front[1] < 2.1 && any(t => [shape(r, t)], t => d.parts(t))) { r.clash.push(d.id); (d.fronts ??= []).push(r.id); }
  return list;
}
