// Step 1: writes the home and lobby as plain triangles, plus the list of pieces that need light, for bake.cpp.
// usage: node tools/light/export.mjs <work folder>      (needs the package "three", version 0.170)
import fs from 'fs';
import plan from '../../plan.js';
import { buildHome } from '../../build.js';
import { buildLobby, lobbyLit } from '../../lobby.js';
import { buildMandir, mandirLit } from '../../mandir.js';
import { cut, baked, leafMeshes, pixels } from '../../light.js';
import { LAMPS } from '../../materials.js';
const out = process.argv[2], mode = process.argv[3] ?? '', mandir = buildMandir(plan, {}); mandir.root.updateMatrixWorld(true); // mode: '' = lobby, mandir, or without (a scene that leaves the mandir out)
const { home, parts } = buildHome(plan, {}), lobby = buildLobby(plan, {}); home.updateMatrixWorld(true); lobby.root.updateMatrixWorld(true);
// What share of the light each surface gives back
const give = { paint: [.8, .77, .72], bath: [.3, .31, .31], teak: [.28, .2, .13], soil: [.05, .04, .03], walnut: [.16, .1, .065], granite: [.02, .02, .02], cabinet: [.8, .76, .67], linen: [.62, .55, .46], cotton: [.85, .82, .75], wool: [.5, .44, .37], olive: [.16, .15, .08], steel: [.5, .48, .45], black: [.015, .015, .015], ceramic: [.87, .85, .8], screen: [.01, .01, .01], mirror: [.7, .7, .7], brass: [.5, .36, .15], pot: [.06, .055, .05], sign: [.03, .025, .02], flute: [.16, .1, .065], ivory: [.8, .75, .67], marigold: [.75, .2, .01], leaf: [.06, .11, .02], coconut: [.15, .08, .04], tread: [.64, .59, .5], stone: [.64, .59, .5], threshold: [.64, .59, .5], marble: [.64, .59, .5], clad: [.55, .47, .37], lobby: [.64, .59, .5] };
const own = (m, mat) => LAMPS[m.name === 'mandir' ? { led: 'glow', spot: 'pin', flame: 'flame', under: 'under' }[mat] : mat], T = [], tri = (m, mat) => { const lamp = own(m, mat) ?? [0, 0, 0], c = own(m, mat) ? [0, 0, 0] : give[mat] ?? give[mat.split(' ')[0]]; if (!c) throw new Error(mat); const p = m.geometry.attributes.position, I = m.geometry.index.array, v = [0, 1, 2].map(() => m.position.clone()); for (let i = 0; i < I.length; i += 3) { v.forEach((q, k) => q.fromBufferAttribute(p, I[i + k]).applyMatrix4(m.matrixWorld)); T.push(...v.flatMap(q => q.toArray()), ...c, ...lamp); } };
// BEFORE = an older plan.js (as .mjs): with mode 'without', the scene is the home as that plan had it
const scene = process.env.BEFORE && mode === 'without' ? buildHome((await import(process.env.BEFORE)).default, {}).home : home; scene.updateMatrixWorld(true);
for (const root of [scene, lobby.root, ...(mode === 'without' ? [] : [mandir.root])]) root.traverse(m => { if (m.isMesh && m.userData.mat !== 'glass') tri(m, m.userData.mat); });
fs.writeFileSync(out + '/tris.bin', Buffer.from(new Float32Array(T).buffer));
// Pieces: each is a rectangle in a picture. The lobby gets its own picture; of the home only the private foyer is done again.
const head = [], V = [], add = (m, c, places, first, size, pic) => { const p = c.geo.attributes.position, n = c.geo.attributes.normal, I = c.geo.index.array, mine = c.charts.map(() => []); for (let i = 0; i < I.length; i += 3) mine[c.of[I[i]]].push(i);
  c.charts.forEach((h, k) => { const q = places.slice((first + k) * 4, (first + k) * 4 + 4); head.push(pic, ...q, h.ax, h.sg, h.u, h.v, h.lo[h.u], h.hi[h.u], h.lo[h.v], h.hi[h.v], V.length / 24, mine[k].length);
    for (const t of mine[k]) for (let j = 0; j < 3; j++) { const i = I[t + j], l = m.position.clone().fromBufferAttribute(p, i), a = l.clone().applyMatrix4(m.matrixWorld), b = a.clone().fromBufferAttribute(n, i).transformDirection(m.matrixWorld); V.push(l.getComponent(h.u), l.getComponent(h.v), ...a.toArray(), ...b.toArray()); } }); };
const near = mode ? mandirLit(mandir) : lobbyLit(lobby), rects = []; for (const [m, c] of near) for (const h of c.charts) rects.push([pixels(h.hi[h.u] - h.lo[h.u], m.userData.res), pixels(h.hi[h.v] - h.lo[h.v], m.userData.res)]);
let size = mode ? 256 : 512, spots; for (;; size += 128) { spots = []; let x = 1, y = 1, row = 0, ok = true; for (const i of rects.map((_, i) => i).sort((a, b) => rects[b][1] - rects[a][1] || rects[b][0] - rects[a][0])) { const [w, h] = rects[i]; if (x + w + 1 > size) { x = 1; y += row + 1; row = 0; } if (w + 2 > size || y + h + 1 > size) { ok = false; break; } spots[i] = [x, y, w, h]; x += w + 1; row = Math.max(row, h); } if (ok) break; }
const places = spots.flat(); let f = 0; for (const [m, c] of near) { add(m, c, places, f, size, 0); f += c.charts.length; }
const old = JSON.parse(fs.readFileSync(new URL('../../light-places.json', import.meta.url))); let n = 0, done = 0; for (const [m, g] of baked(parts)) { const c = cut(m.geometry, g === 'shell'); add(m, c, old.places, n, old.size, 1); n += c.charts.length; }
const doors = leafMeshes(parts).map(([m, i]) => [m, i, cut(m.geometry, false)]), one = doors.reduce((s, d) => s + d[2].charts.length, 0); if ((n + one * 2) * 4 !== old.places.length) throw new Error('the home no longer matches light-places.json');
{ let k = n; for (const [m, i, c] of doors) { if (i === 0) add(m, c, old.places, k, old.size, 1); k += c.charts.length; } } // the front door, shut
fs.writeFileSync(out + '/charts.bin', Buffer.from(new Float32Array(head).buffer)); fs.writeFileSync(out + '/verts.bin', Buffer.from(new Float32Array(V).buffer)); fs.writeFileSync(out + '/lobby.json', JSON.stringify({ bytes: 0, size, steps: 256, low: 16, places }));
console.log({ triangles: T.length / 15, pieces: head.length / 15, lobbyPieces: rects.length, size, lobbyDots: rects.reduce((s, r) => s + r[0] * r[1], 0), homeMatches: true });
