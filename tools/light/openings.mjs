// The light of everything that opens (open.js), step 1: writes one scene per round for bake.cpp.
// usage: node tools/light/openings.mjs <work folder> <a copy of the project from before the change>
// Round 0 has everything shut. In each other round some fronts stand open, never two that could shade each other.
// What looks the same as in the old copy takes its light from there, so a shut cupboard looks exactly as it did.
import fs from 'fs';
import path from 'path';
import { pathToFileURL } from 'url';
import * as THREE from 'three';
import plan from '../../plan.js';
import { buildHome } from '../../build.js';
import { Walker } from '../../walk.js';
import { buildOpenings, openLit } from '../../open.js';
import { cut, baked, leafMeshes, pixels, coords } from '../../light.js';
import { LAMPS } from '../../materials.js';
import { give } from './surfaces.mjs';
const out = process.argv[2], was = path.resolve(process.argv[3]), here = new URL('../../', import.meta.url), load = f => import(pathToFileURL(path.join(was, f))), oldPlan = (await load('plan.js')).default, oldBuild = (await load('build.js')).buildHome;
// 1. The home without its cupboards keeps its places on the old map
const table = JSON.parse(fs.readFileSync(path.join(was, 'light-places.json'))), key = (g, m, h) => [g, m.name, m.userData.mat, h.ax, h.sg, ...h.lo.map(v => v.toFixed(4)), ...h.hi.map(v => v.toFixed(4))].join();
const pieces = parts => { const all = []; for (const [m, g] of baked(parts)) for (const h of cut(m.geometry, g === 'shell').charts) all.push([key(g, m, h), h, m, g]); for (const pose of ['shut', 'open']) for (const [m, i] of leafMeshes(parts)) for (const h of cut(m.geometry, false).charts) all.push([key(pose + i, m, h), h, m, pose]); return all; };
const before = pieces(oldBuild(oldPlan, {}).parts), { home, parts } = buildHome(plan, {}), now = pieces(parts); if (before.length * 4 !== table.places.length) throw new Error('the old copy does not match its own light');
let mine; { const at = new Map(); before.forEach(([k], i) => at.has(k) ? at.get(k).push(i) : at.set(k, [i])); const places = []; for (const [k] of now) { const i = at.get(k)?.shift(); if (i === undefined) throw new Error('new or moved: ' + k); places.push(...table.places.slice(i * 4, i * 4 + 4)); } mine = places; fs.writeFileSync(new URL('light-places.json', here), JSON.stringify({ ...table, places })); console.log('home: kept', now.length, 'of', before.length, 'pieces'); }
// Where each corner of the home lies on that map, so that rays can read the light there
const onMap = new Map(); { let n = 0; const take = (m, c) => { onMap.set(m, { c, uv: coords(c, mine, table.size, n) }); n += c.charts.length; }; for (const [m, g] of baked(parts)) take(m, cut(m.geometry, g === 'shell')); for (const [m] of leafMeshes(parts)) take(m, cut(m.geometry, false)); }
// 2. Rounds. The last one has everything open: it lights the front edges of the cases
const me = new Walker(plan), o = buildOpenings(plan, {}, me.fronts), list = openLit(o), v = new THREE.Vector3(), mid = f => { const [a, , c] = f.front; return [f.c[0] + (a + c) / 2 * f.ax[0] + f.z * f.az[0], f.c[1] + (a + c) / 2 * f.ax[1] + f.z * f.az[1]]; }, round = new Map(); let rounds = 1;
for (const f of o.fronts) { const m = mid(f), near = o.fronts.filter(q => round.has(q.id) && (f.clash.includes(q.id) || Math.hypot(mid(q)[0] - m[0], mid(q)[1] - m[1]) < 1.5)).map(q => round.get(q.id)); let r = 1; while (near.includes(r)) r++; round.set(f.id, r); rounds = Math.max(rounds, r + 1); }
const all = rounds++; const pose = r => { for (const f of o.fronts) f.set(r === all || round.get(f.id) === r ? 1 : 0); home.updateMatrixWorld(true); o.root.updateMatrixWorld(true); };
// 3. Where each piece gets its light: { from } the old map, or { round }. edge: a board's front edge, which was hidden behind a door until now
const world = (m, h) => { const a = new THREE.Vector3(...h.lo).applyMatrix4(m.matrixWorld), b = new THREE.Vector3(...h.hi).applyMatrix4(m.matrixWorld), n = v.set(0, 0, 0).setComponent(h.ax, h.sg).transformDirection(m.matrixWorld), ax = [0, 1, 2].find(i => Math.abs(n.getComponent(i)) > .9); return { ax, sg: Math.sign(n.getComponent(ax)), lo: a.clone().min(b).toArray(), hi: a.clone().max(b).toArray() }; };
const flatOld = before.map(([, h, m, g], i) => ({ h, mat: m.userData.mat, g, i })).filter(q => q.g === 'things'), plane = h => h.sg > 0 ? h.hi[h.ax] : h.lo[h.ax];
function same(m, h) { // the old piece this one lies on, and its corners there
  const w = world(m, h), q = flatOld.find(({ h: e, mat }) => mat === m.userData.mat && e.ax === w.ax && e.sg === w.sg && Math.abs(plane(e) - plane(w)) < .003 && [e.u, e.v].every(a => w.lo[a] > e.lo[a] - .004 && w.hi[a] < e.hi[a] + .004)); if (!q) return null;
  const [x, y, W, H] = table.places.slice(q.i * 4, q.i * 4 + 4), e = q.h, to = (s, t) => { const p = [0, 0, 0]; p[h.ax] = h.sg > 0 ? h.hi[h.ax] : h.lo[h.ax]; p[h.u] = s ? h.hi[h.u] : h.lo[h.u]; p[h.v] = t ? h.hi[h.v] : h.lo[h.v]; const P = v.set(...p).applyMatrix4(m.matrixWorld).toArray(), f = a => Math.min(1, Math.max(0, (P[a] - e.lo[a]) / Math.max(1e-6, e.hi[a] - e.lo[a]))); return [x + f(e.u) * (W - 1), y + f(e.v) * (H - 1)]; };
  return { box: [x, y, W, H], at: [to(0, 0), to(1, 0), to(0, 1)] };
}
const cellOf = (w, k) => { const p = w.lo.map((a, i) => (a + w.hi[i]) / 2); p[w.ax] = plane(w) + w.sg * .01; return o.fronts.find(f => { const x = p[0] - f.c[0], z = p[2] - f.c[1], u = x * f.ax[0] + z * f.ax[1], d = x * f.az[0] + z * f.az[1], c = f.cell; return u > c[0] - k && u < c[3] + k && p[1] > c[1] - k && p[1] < c[4] + k && d > c[2] - k && d < c[5] + k; }); };
pose(0); const want = []; // one entry per place on the map, in the order the page reads them
for (const [m, c] of list) { const role = m.userData.role, first = want.length;
  if (role === 'face') { c.charts.forEach((h, i) => { const s = same(m, h); want.push({ m, c, i, from: s, unit: o.fronts.find(f => f.id === m.userData.front).of, twin: s ? null : first + c.charts.length + i }); }); c.charts.forEach((h, i) => want.push({ m, c, i, round: round.get(m.userData.front), unit: o.fronts.find(f => f.id === m.userData.front).of })); }
  else c.charts.forEach((h, i) => { if (role === 'in') return want.push({ deep: true, m, c, i, round: round.get(m.userData.front), unit: o.fronts.find(f => f.id === m.userData.front).of }); const w = world(m, h), own = cellOf(w, 0), rim = own ?? cellOf(w, .03), edge = rim && w.ax !== 1 && w.sg * rim.az[w.ax / 2] > .9, s = own || edge ? null : same(m, h); want.push(s ? { m, c, i, from: s, unit: rim?.of } : { deep: !!own, m, c, i, round: own ? round.get(own.id) : rim ? all : 1, unit: rim?.of, dull: !rim }); }); }
const res = q => q.dull ? .25 : .025, rects = want.map(q => { if (q.twin != null) return null; const h = q.c.charts[q.i]; return [pixels(h.hi[h.u] - h.lo[h.u], res(q)), pixels(h.hi[h.v] - h.lo[h.v], res(q))]; });
const spots = [], order = rects.map((_, i) => i).filter(i => rects[i]).sort((a, b) => rects[b][1] - rects[a][1] || rects[b][0] - rects[a][0]); let size = 512; for (;; size += 64) { let x = 1, y = 1, row = 0, ok = true; for (const i of order) { const [w, h] = rects[i]; if (x + w + 1 > size) { x = 1; y += row + 1; row = 0; } if (w + 2 > size || y + h + 1 > size) { ok = false; break; } spots[i] = [x, y, w, h]; x += w + 1; row = Math.max(row, h); } if (ok) break; }
want.forEach((q, i) => { if (q.twin != null) spots[i] = spots[q.twin]; });
// 4. Scenes and pieces
const shut = new Set(want.map((q, i) => q.from && q.m.userData.role === 'face' ? i : -1)); let total = 0;
for (let r = 0; r < rounds; r++) {
  const dir = `${out}/r${r}`; fs.mkdirSync(dir, { recursive: true }); pose(r); const T = [], p = [0, 1, 2].map(() => new THREE.Vector3());
  const tri = m => { const mat = m.userData.mat; if (mat === 'glass') return; const known = onMap.get(m), g = known ? known.c.geo : m.geometry, pos = g.attributes.position, tint = g.attributes.color, I = g.index.array, lamp = LAMPS[mat] ?? [0, 0, 0], c = LAMPS[mat] ? [0, 0, 0] : give[mat] ?? give[mat.split(' ')[0]]; if (!c && !tint) throw new Error(mat);
    for (let i = 0; i < I.length; i += 3) { p.forEach((q, k) => q.fromBufferAttribute(pos, I[i + k]).applyMatrix4(m.matrixWorld)); T.push(...p[0].toArray(), ...p[1].toArray(), ...p[2].toArray(), ...(tint ? [tint.getX(I[i]), tint.getY(I[i]), tint.getZ(I[i])].map(q => q * .9) : c), ...lamp, ...(known ? [0, 1, 2].flatMap(k => [known.uv[I[i + k] * 2], known.uv[I[i + k] * 2 + 1]]) : [-1, -1, -1, -1, -1, -1])); } };
  home.traverse(m => { if (m.isMesh) tri(m); }); for (const m of o.list) if (m.visible && m.parent.visible) tri(m);
  const head = [], V = [], ids = []; want.forEach((q, i) => { if (r ? q.round !== r : !shut.has(i)) return; ids.push(i); const { m, c } = q, h = c.charts[q.i], g = c.geo.attributes, I = c.geo.index.array; c.mine ??= (() => { const a = c.charts.map(() => []); for (let t = 0; t < I.length; t += 3) a[c.of[I[t]]].push(t); return a; })(); head.push(m.userData.role === 'face' ? 0 : .5, ...spots[i], h.ax, h.sg, h.u, h.v, h.lo[h.u], h.hi[h.u], h.lo[h.v], h.hi[h.v], V.length / 24, c.mine[q.i].length);
    for (const t of c.mine[q.i]) for (let j = 0; j < 3; j++) { const l = new THREE.Vector3().fromBufferAttribute(g.position, I[t + j]), a = l.clone().applyMatrix4(m.matrixWorld), n = new THREE.Vector3().fromBufferAttribute(g.normal, I[t + j]).transformDirection(m.matrixWorld); V.push(l.getComponent(h.u), l.getComponent(h.v), a.x, a.y, a.z, n.x, n.y, n.z); } });
  for (const [f, a] of [['tris', T], ['charts', head], ['verts', V]]) fs.writeFileSync(`${dir}/${f}.bin`, Buffer.from(new Float32Array(a).buffer)); const dots = ids.reduce((s, i) => s + spots[i][2] * spots[i][3], 0); total += dots; console.log('round', r, 'triangles', T.length / 21, 'pieces', ids.length, 'dots', dots, [...round].filter(([, q]) => q === r).map(q => q[0]).join(' ')); fs.writeFileSync(`${dir}/ids.json`, JSON.stringify(ids));
}
fs.writeFileSync(`${out}/open.json`, JSON.stringify({ size, rounds, sunny: want.filter(q => q.m.userData.role === 'case').map(q => q.from ? 1 : 0).join(''), places: spots.flat(), from: want.map(q => q.from ?? 0), unit: want.map(q => q.unit ?? ''), deep: want.map(q => q.deep && q.unit !== 'fridge' ? 1 : 0) })); console.log({ size, rounds, places: want.length, dots: total, fromOld: want.filter(q => q.from).length });
