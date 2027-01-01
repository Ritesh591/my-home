// Shapes with softened edges. Everything is gathered per material, so the whole home draws in a few calls.
import * as THREE from 'three';

let seed = 11; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;

const TINTED = new Set(['goods', 'cloth']), shade = new THREE.Color(); // these take the colour in bag.tint, corner by corner

export class Bag {
  constructor() { this.m = {}; this.at = new THREE.Matrix4(); this.tint = '#fff'; }
  // uv is in metres. grain is the axis the texture's long direction follows. Each piece starts at its own place in the texture.
  put(mat, P, N, I, { grain = 'x', move = true, matrix, sides, map, tints } = {}) {
    const b = this.m[mat] ??= { P: [], N: [], U: [], I: [] }, s = b.P.length / 3, M = this.at.clone(), g = 'xyz'.indexOf(grain), du = move ? rnd() * 9 : 0, dv = move ? rnd() * 9 : 0;
    if (matrix) M.multiply(matrix); const R = new THREE.Matrix3().setFromMatrix4(M), v = new THREE.Vector3(), n = new THREE.Vector3();
    const U = new Float32Array(P.length / 3 * 2);
    for (let i = 0; i < P.length / 3; i++) {
      if (map) { U[i * 2] = map[i * 2] + du; U[i * 2 + 1] = map[i * 2 + 1] + dv; continue; }
      const a = [Math.abs(N[i * 3]), Math.abs(N[i * 3 + 1]), Math.abs(N[i * 3 + 2])], face = sides ? sides[i] : a[0] > a[1] && a[0] > a[2] ? 0 : a[1] > a[2] ? 1 : 2;
      const p = [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], rest = [0, 1, 2].filter(q => q !== face), along = rest.includes(g) ? g : rest[0], across = rest.find(q => q !== along);
      U[i * 2] = p[along] + du + face * 1.7; U[i * 2 + 1] = p[across] + dv + face * .37;
    }
    for (let i = 0; i < P.length / 3; i++) { v.fromArray(P, i * 3).applyMatrix4(M); n.fromArray(N, i * 3).applyMatrix3(R).normalize(); b.P.push(v.x, v.y, v.z); b.N.push(n.x, n.y, n.z); b.U.push(U[i * 2], U[i * 2 + 1]); }
    for (const i of I) b.I.push(i + s);
    if (TINTED.has(mat)) { b.C ??= []; shade.set(this.tint); for (let i = 0; i < P.length / 3; i++) { if (tints) shade.set(tints[i]); b.C.push(shade.r, shade.g, shade.b); } }
  }
  // Rounded box from corner to corner. fold(x, y, z) pushes the surface out, for cloth.
  box(mat, x0, y0, z0, x1, y1, z1, r = .003, o = {}) {
    const lo = [x0, y0, z0], hi = [x1, y1, z1], c = lo.map((v, i) => (v + hi[i]) / 2), h = lo.map((v, i) => (hi[i] - v) / 2); r = Math.min(r, ...h.map(v => v * .98));
    const seg = o.seg ?? (r > .02 ? 4 : r > .008 ? 2 : 1), P = [], N = [], I = [], sides = [];
    const line = (half, more) => { const a = []; for (let i = 0; i < seg; i++) a.push([-1, (seg - i) / seg]); for (let i = 0; i <= more; i++) a.push([0, i / more * 2 - 1]); for (let i = 1; i <= seg; i++) a.push([1, i / seg]); return a.map(([s, t]) => s ? [s * (half - r), s * t] : [t * (half - r), 0]); };
    for (let ax = 0; ax < 3; ax++) for (const sg of [-1, 1]) {
      const u = (ax + 1) % 3, v = (ax + 2) % 3, n = o.fold ? k => Math.max(1, Math.round(h[k] * 2 / (o.cell ?? .04))) : () => 1, A = line(h[u], n(u)), B = line(h[v], n(v)), s = P.length / 3;
      for (const a of A) for (const b of B) {
        const d = [0, 0, 0], q = [0, 0, 0]; d[ax] = sg; d[u] = Math.tan(a[1] * Math.PI / 4); d[v] = Math.tan(b[1] * Math.PI / 4); q[ax] = sg * (h[ax] - r); q[u] = a[0]; q[v] = b[0];
        const l = Math.hypot(...d), nn = d.map(t => t / l), p = q.map((t, i) => t + nn[i] * r + c[i]);
        if (o.fold) { const f = o.fold(...p), e = .004, gr = [0, 1, 2].map(i => { const w = [...p]; w[i] += e; return (o.fold(...w) - f) / e; }), dt = gr[0] * nn[0] + gr[1] * nn[1] + gr[2] * nn[2]; for (let i = 0; i < 3; i++) p[i] += nn[i] * f; const m = nn.map((t, i) => t - (gr[i] - t * dt)), ml = Math.hypot(...m); N.push(...m.map(t => t / ml)); } else N.push(...nn);
        P.push(...p); sides.push(ax);
      }
      const w = B.length; for (let i = 0; i < A.length - 1; i++) for (let j = 0; j < w - 1; j++) { const a = s + i * w + j, q = [a, a + w, a + w + 1, a + 1]; I.push(...(sg > 0 ? [q[0], q[1], q[2], q[0], q[2], q[3]] : [q[0], q[2], q[1], q[0], q[3], q[2]])); }
    }
    this.put(mat, P, N, I, { ...o, sides });
  }
  // Turned shape: profile is [radius, height] from bottom to top; sx, sz stretch it into an oval.
  turn(mat, x, y, z, profile, { n = 28, sx = 1, sz = 1, ...o } = {}) {
    const g = new THREE.LatheGeometry(profile.map(p => new THREE.Vector2(p[0], p[1])), n); g.scale(sx, 1, sz); g.translate(x, y, z); const N = g.attributes.normal;
    if (sx !== 1 || sz !== 1) for (let i = 0; i < N.count; i++) { const v = new THREE.Vector3(N.getX(i) * sz, N.getY(i), N.getZ(i) * sx).normalize(); N.setXYZ(i, v.x, v.y, v.z); }
    const big = Math.max(...profile.map(p => p[0])), run = [0]; profile.forEach((p, i) => i && run.push(run[i - 1] + Math.hypot(p[0] - profile[i - 1][0], p[1] - profile[i - 1][1])));
    const map = []; for (let i = 0; i <= n; i++) for (let j = 0; j < profile.length; j++) { const p = g.attributes.position, k = i * profile.length + j; if (o.flatTop) map.push(p.getX(k), p.getZ(k) + p.getY(k)); else map.push(run[j], i / n * 6.283 * big); }
    this.put(mat, [...g.attributes.position.array], [...N.array], [...g.index.array], { map, ...o });
  }
  disc(mat, x, y0, y1, z, r, e = .003, o = {}) { this.turn(mat, x, 0, z, [[0, y0], [r - e, y0], [r - e * .3, y0 + e * .3], [r, y0 + e], [r, y1 - e], [r - e * .3, y1 - e * .3], [r - e, y1], [0, y1]], { n: r > .15 ? 48 : 20, flatTop: r > .1, ...o }); }
  rod(mat, a, b, r, o = {}) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), L = A.distanceTo(B), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()), g = new THREE.CapsuleGeometry(r, Math.max(.001, L - 2 * r), (o.n ?? 12) < 9 ? 1 : 3, o.n ?? 12);
    this.put(mat, [...g.attributes.position.array], [...g.attributes.normal.array], [...g.index.array], { map: Array.from(g.attributes.uv.array, (v, i) => i % 2 ? v * 6.283 * r : 0).map((v, i, a) => i % 2 ? g.attributes.uv.array[i - 1] * 6.283 * r : g.attributes.uv.array[i + 1] * L), ...o, matrix: new THREE.Matrix4().compose(A.add(B).multiplyScalar(.5), q, new THREE.Vector3(1, 1, 1)) });
  }
  // Stuffed cushion, w x h, t thick, standing on its lower edge; matrix places it.
  cushion(mat, w, h, t, matrix, o = {}) {
    const n = 22, P = [], N = [], I = [], f = (u, v, s) => { const a = 1 - u ** 4, b = 1 - v ** 4, pinch = 1 - .07 * (1 - u * u) * v * v, pin2 = 1 - .07 * (1 - v * v) * u * u; return [u * w / 2 * pin2, v * h / 2 * pinch, s * (.006 + t / 2 * Math.pow(Math.max(0, a * b), .42) * (1 + .05 * Math.sin(5 * u + 3 * v)))]; };
    for (const s of [-1, 1]) { const k = P.length / 3; for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) { const c = i => { const x = i / n * 2 - 1; return Math.sin(x * Math.PI / 2); }, u = c(i), v = c(j), p = f(u, v, s), e = .01, q = f(Math.min(1, u + e), v, s), q0 = f(Math.max(-1, u - e), v, s), r = f(u, Math.min(1, v + e), s), r0 = f(u, Math.max(-1, v - e), s), m = new THREE.Vector3(q[0] - q0[0], q[1] - q0[1], q[2] - q0[2]).cross(new THREE.Vector3(r[0] - r0[0], r[1] - r0[1], r[2] - r0[2])).multiplyScalar(s).normalize(); P.push(...p); N.push(m.x, m.y, m.z); }
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const a = k + i * (n + 1) + j, q = [a, a + n + 1, a + n + 2, a + 1]; I.push(...(s > 0 ? [q[0], q[1], q[2], q[0], q[2], q[3]] : [q[0], q[2], q[1], q[0], q[3], q[2]])); } }
    // close the thin rim
    const R = []; for (let i = 0; i < n; i++) R.push([i * (n + 1), (i + 1) * (n + 1)]), R.push([(i + 1) * (n + 1) + n, i * (n + 1) + n]), R.push([i + 1, i]), R.push([n * (n + 1) + i, n * (n + 1) + i + 1]);
    const back = (n + 1) ** 2; for (const [a, b] of R) I.push(a, b, b + back, a, b + back, a + back);
    this.put(mat, P, N, I, { map: P.filter((_, i) => i % 3 < 2), ...o, matrix });
  }
  geometries() { return Object.fromEntries(Object.entries(this.m).map(([k, b]) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(b.P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(b.N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(b.U, 2)); if (b.C) g.setAttribute('color', new THREE.Float32BufferAttribute(b.C, 3)); g.setIndex(b.I); return [k, g]; })); }
}

const uniq = a => [...new Set(a.map(v => Math.round(v * 1e4) / 1e4))].sort((p, q) => p - q);
const D = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];

// Joined boxes with holes cut out, like solid() in build.js, but with every outward edge rounded by r.
// pick(point, normal) names the material of each face. Planes listed in flat stay sharp, because they sit against the floor or ceiling.
export function softSolid(bag, add, cut, { r = .005, split = [], flat = [], pick }) {
  const all = [...add, ...cut], X = [0, 1, 2].map(a => uniq([...all.flatMap(b => [b[a], b[a + 3]]), ...split.flatMap(b => a === 1 ? [] : a ? [b[1], b[3]] : [b[0], b[2]])])), n = X.map(a => a.length - 1);
  const full = new Uint8Array(n[0] * n[1] * n[2]), id = (i, j, k) => (i * n[1] + j) * n[2] + k;
  const mark = (b, v) => { const R = [0, 1, 2].map(a => { const o = []; for (let i = 0; i < n[a]; i++) { const m = (X[a][i] + X[a][i + 1]) / 2; if (m > b[a] && m < b[a + 3]) o.push(i); } return o; }); for (const i of R[0]) for (const j of R[1]) for (const k of R[2]) full[id(i, j, k)] = v; };
  add.forEach(b => mark(b, 1)); cut.forEach(b => mark(b, 0));
  const has = c => c.every((v, a) => v >= 0 && v < n[a]) && full[id(...c)] === 1, plus = (a, b) => a.map((v, i) => v + b[i]);
  const isFlat = (d, c) => { const v = D[d]; return v[1] !== 0 && flat.some(y => Math.abs(X[1][c[1] + (v[1] > 0 ? 1 : 0)] - y) < 1e-4); };
  const inset = new Map(), at = new Map(), faces = [], edges = [], inner = [], walked = new Set(), E = (a, b) => [...a, ...b].map(v => Math.round(v * 2e4)).join(), K = (v, d) => v.join() + '/' + d;
  for (let i = 0; i < n[0]; i++) for (let j = 0; j < n[1]; j++) for (let k = 0; k < n[2]; k++) { const c = [i, j, k]; if (!has(c)) continue;
    for (let d = 0; d < 6; d++) { if (has(plus(c, D[d]))) continue; const ax = d >> 1, u = (ax + 1) % 3, v = (ax + 2) % 3;
      const V = (a, b) => { const q = [...c]; q[ax] += d % 2 ? 0 : 1; q[u] += a; q[v] += b; return q; }, quad = [V(0, 0), V(1, 0), V(1, 1), V(0, 1)]; faces.push([d, quad, c]);
      quad.forEach(q => { const w = q.join(); (at.get(w) ?? at.set(w, new Set()).get(w)).add(d); });
      for (const [e, p, q] of [[u * 2, 1, 2], [u * 2 + 1, 3, 0], [v * 2, 2, 3], [v * 2 + 1, 0, 1]]) { const s = plus(c, D[e]), over = plus(s, D[d]); if (has(over) && d < (e ^ 1)) inner.push([d, e ^ 1, quad[p], quad[q], c]); if (has(s) || has(over) || isFlat(e, c) || isFlat(d, c)) continue;
        for (const w of [quad[p], quad[q]]) { const key = K(w, d); (inset.get(key) ?? inset.set(key, new Set()).get(key)).add(e); }
        if (d < e) edges.push([d, e, quad[p], quad[q], c]); } } }
  const P = (v, d) => { const p = v.map((q, a) => X[a][q]); for (const e of inset.get(K(v, d)) ?? []) for (let a = 0; a < 3; a++) p[a] -= D[e][a] * r; return p; };
  const out = {}, tri = (m, pts, nor, corner) => { // fan, turned to face outward; a corner follows the edges already around it
    const b = out[m] ??= { P: [], N: [], U: [], I: [] }, s = b.P.length / 3, mid = nor.reduce((a, q) => plus(a, q), [0, 0, 0]);
    let A = pts[0], ok = 0; for (let i = 1; i < pts.length - 1; i++) { const a = pts[i].map((q, k) => q - A[k]), c = pts[i + 1].map((q, k) => q - A[k]); ok += (a[1] * c[2] - a[2] * c[1]) * mid[0] + (a[2] * c[0] - a[0] * c[2]) * mid[1] + (a[0] * c[1] - a[1] * c[0]) * mid[2]; }
    if (corner) { let vote = 0; pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; vote += (walked.has(E(q, p)) ? 1 : 0) - (walked.has(E(p, q)) ? 1 : 0); }); ok = vote || ok; }
    const o = ok < 0 ? [...pts.keys()].reverse() : [...pts.keys()];
    o.forEach((i, k) => walked.add(E(pts[i], pts[o[(k + 1) % o.length]])));
    for (const i of o) { b.P.push(...pts[i]); b.N.push(...nor[i]); const [x, y, z] = pts[i], q = nor[0]; b.U.push(...(q[1] ? [x, z] : q[0] ? [z, y] : [x, y])); }
    for (let i = 1; i < pts.length - 1; i++) b.I.push(s, s + i, s + i + 1);
  };
  const mats = new Map(), name = (d, c) => { const p = c.map((q, a) => (X[a][q] + X[a][q + 1]) / 2), ax = d >> 1; p[ax] = X[ax][c[ax] + (d % 2 ? 0 : 1)]; return pick(p, D[d]); };
  for (const [d, quad, c] of faces) { const m = name(d, c); quad.forEach(v => mats.set(v.join(), m)); if (m) tri(m, quad.map(v => P(v, d)), quad.map(() => D[d])); }
  for (const [d, e, a, b, c] of edges) { const m = name(d, c); if (m) tri(m, [P(a, d), P(b, d), P(b, e), P(a, e)], [D[d], D[d], D[e], D[e]]); }
  // Inward corners need a sliver where one side was pulled back and the other was not.
  for (const [d, e, a, b, c] of inner) { const m = name(d, c), all = [[P(a, d), D[d]], [P(b, d), D[d]], [P(b, e), D[e]], [P(a, e), D[e]]], p = all.filter(([q], i) => Math.hypot(...q.map((v, k) => v - all[(i + 1) % 4][0][k])) > 1e-6); if (m && p.length > 2) tri(m, p.map(q => q[0]), p.map(q => q[1]), true); }
  for (const [w, ds] of at) { if (ds.size < 3) continue; const v = w.split(',').map(Number), pts = [], nor = []; for (const d of ds) { const p = P(v, d); if (!pts.some(q => Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) < 1e-6)) { pts.push(p); nor.push(D[d]); } }
    if (pts.length < 3 || !mats.get(w)) continue; if (pts.length > 3) { const c = [0, 1, 2].map(a => pts.reduce((s, p) => s + p[a], 0) / pts.length), z = new THREE.Vector3(...nor.reduce((a, q) => plus(a, q), [0, 0, 0])).normalize(), ux = new THREE.Vector3(...pts[0].map((q, a) => q - c[a])).normalize(), vy = z.clone().cross(ux), an = pts.map(p => { const t = new THREE.Vector3(...p.map((q, a) => q - c[a])); return Math.atan2(t.dot(vy), t.dot(ux)); }), o = [...pts.keys()].sort((a, b) => an[a] - an[b]); tri(mats.get(w), o.map(i => pts[i]), o.map(i => nor[i]), true); } else tri(mats.get(w), pts, nor, true); }
  for (const [m, g] of Object.entries(out)) { const b = bag.m[m] ??= { P: [], N: [], U: [], I: [] }, s = b.P.length / 3, M = bag.at, R = new THREE.Matrix3().setFromMatrix4(M), v = new THREE.Vector3();
    for (let i = 0; i < g.P.length; i += 3) { v.fromArray(g.P, i).applyMatrix4(M); b.P.push(v.x, v.y, v.z); v.fromArray(g.N, i).applyMatrix3(R); b.N.push(v.x, v.y, v.z); } for (const q of g.U) b.U.push(q); for (const i of g.I) b.I.push(i + s); }
  return out;
}
