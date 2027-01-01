// Draws everything that opens: hollow cases with shelves, the doors and drawers in front of them, and the things inside (goods.js).
// Sizes come from fronts.js, so what you see is what the walker bumps into.
import * as THREE from 'three';
import { Bag } from './shapes.js';
import { TURN } from './fronts.js';
import { Kit, FILL } from './goods.js';
import { cut } from './light.js';

const move = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z), S = .018; // S: thickness of a board

// The case round its cells. Boards that show from outside keep the size of the piece of furniture, so their light still fits.
function carcass(b, cells, kind, dip) { // dip: [from, to, height], where a sink hangs down
  const all = cells.map(c => c.cell), X0 = Math.min(...all.map(c => c[0])), X1 = Math.max(...all.map(c => c[3])), y0 = Math.min(...all.map(c => c[1])), y1 = Math.max(...all.map(c => c[4])), z0 = all[0][2], z1 = all[0][5], m = cells[0].mat, up = { grain: 'y' };
  const walls = [...new Set(all.flatMap(c => [c[0], c[3]]).map(v => +v.toFixed(4)))].sort((p, q) => p - q);
  for (const x of walls) { const a = x === walls[0] ? X0 : x === walls.at(-1) ? X1 - S : x - S / 2; b.box(m, a, y0, z0, a + S, dip && a + S > dip[0] && a < dip[1] ? dip[2] : y1, z1, .002, up); }
  const lid = kind !== 'low', gaps = walls.slice(1).map((x, i) => [i ? walls[i] + S / 2 : X0 + S, i === walls.length - 2 ? X1 - S : x - S / 2]);
  if (kind === 'top') { b.box(m, X0, y1 - S, z0, X1, y1 + .0004, z1, .002); b.box(m, X0 + S, y0, z0, X1 - S, y0 + S, z1, .002); }
  for (const [p, q] of gaps) { if (kind !== 'top') { b.box(m, p, y0, z0, q, y0 + S, z1, .002); if (lid) b.box(m, p, y1 - S, z0, q, y1, z1, .002); } b.box(m, p, y0 + S, z0, q, y1 - (lid ? S : 0), z0 + .008, .001, up); }
}
const HANDLE = { // in the piece's own axes
  wardrobe(b, r) { const [x0, , x1] = r.front, q = r.hinge > 0 ? x0 + .0385 : x1 - .0385; b.box('black', q - .006, .9, r.z, q + .006, 1.4, r.z + .02, .003, { grain: 'y' }); },
  nightstand(b, r) { const y = r.no ? .41 : .235; b.box('black', -.05, y - .005, r.z, .05, y + .005, r.z + .014, .003); },
  basin(b, r) { b.box('black', -.06, .72, r.z, .06, .73, r.z + .014, .003); },
  kitchen(b, r) { const [x0, y0, x1, y1] = r.front, m = (x0 + x1) / 2, q = r.hinge > 0 ? x0 + .0335 : x1 - .0335; if (!r.hinge) b.box('black', m - .09, y1 - .035, r.z, m + .09, y1 - .025, r.z + .017, .003); else if (r.high) b.box('black', q - .005, y0 + .05, r.z, q + .005, y0 + .2, r.z + .016, .003); else b.box('black', q - .005, .62, r.z, q + .005, .8, r.z + .017, .003); },
  larder(b, r) { const [x0, , x1] = r.front, q = r.hinge > 0 ? x0 + .033 : x1 - .033; b.box('black', q - .005, .62, r.z, q + .005, .8, r.z + .016, .003); },
  fridge(b, r) { const [a, c] = r.no ? [.76, 1.3] : [.4, .66], x = r.front[0] + .05; b.rod('steel', [x, a, r.z + .023], [x, c, r.z + .023], .009); for (const y of [a + .03, c - .03]) b.rod('steel', [x, y, r.z - .004], [x, y, r.z + .023], .006); },
};

export function buildOpenings(plan, M, list) {
  const root = new THREE.Group(), cases = new Bag(), out = { root, fronts: [], cases: [], list: [] }, of = id => list.filter(r => r.of === id);
  const mesh = (parent, geo, mat, role, id) => { const m = new THREE.Mesh(geo, role === 'face' ? M.front?.(mat) : M.open?.[mat]); m.name = `open ${role} ${mat}`; m.userData = { mat, role, front: id }; m.castShadow = m.receiveShadow = !/glass|cold/.test(mat); parent.add(m); out.list.push(m); return m; };
  const unit = r => new THREE.Matrix4().makeRotationY(TURN[plan.furniture.find(f => f.id === r.of).face] * Math.PI / 180).setPosition(r.c[0], 0, r.c[1]);
  for (const id of new Set(list.map(r => r.of))) { const rs = of(id), r0 = rs[0]; cases.at.copy(unit(r0));
    if (rs[0].type === 'fridge') { const f = r0.front; cases.box('black', f[0] + .01, .004, r0.cell[2], f[2] - .01, .024, r0.cell[5] - .01, .003); for (const r of rs) { const [x0, y0, z0, x1, y1, z1] = r.cell, t = .024; cases.tint = '#eef2f2'; for (const q of [[x0, y0, z0, x0 + t, y1, z1], [x1 - t, y0, z0, x1, y1, z1], [x0 + t, y0, z0, x1 - t, y0 + t, z1], [x0 + t, y1 - t, z0, x1 - t, y1, z1], [x0 + t, y0 + t, z0, x1 - t, y1 - t, z0 + t]]) cases.box('goods', ...q, .004); } continue; }
    if (rs[0].type === 'kitchen') { const sink = plan.furniture.find(f => f.id === id).sink.map(v => r0.c[0] - v).sort((p, q) => p - q); carcass(cases, rs.filter(r => !r.high), 'low', [sink[0] - .01, sink[1] + .01, .68]); const hi = rs.filter(r => r.high), gap = hi.findIndex((r, i) => i && r.cell[0] - hi[i - 1].cell[3] > .05); carcass(cases, hi.slice(0, gap)); carcass(cases, hi.slice(gap)); }
    else carcass(cases, rs, { wardrobe: 'top', nightstand: 'top', tvunit: 'top' }[rs[0].type] ?? 'low');
    for (const r of rs) if (r.fixed) { const [a, b, c, d] = r.front; cases.box(r.mat, a, b, r.z - r.T, c, d, r.z, .003); HANDLE[r.type]?.(cases, r); } }
  for (const r of list) {
    if (r.fixed) continue;
    const U = unit(r), pivot = r.hinge ? [r.hinge > 0 ? r.front[2] : r.front[0], r.z] : [0, 0], own = new THREE.Group(), g = new THREE.Group(), still = new THREE.Group(), face = new Bag(), inner = new Bag(), stuff = new Bag(), [x0, y0, x1, y1] = r.front, [a0, b0, c0, a1, b1, c1] = r.cell;
    own.applyMatrix4(U); g.position.set(pivot[0], 0, pivot[1]); own.add(g); root.add(own, still);
    face.at.copy(move(-pivot[0], 0, -pivot[1])); inner.at.copy(face.at); stuff.at.copy(U);
    const fridge = r.type === 'fridge', seed = [...r.id].reduce((s, c) => s * 31 + c.charCodeAt(0) | 0, 7) >>> 8;
    if (fridge) face.box('steel', x0, y0, r.z - r.T, x1, y1, r.z, .008, { grain: 'y', seg: 3 }); else face.box(r.mat, x0, y0, r.z - r.T, x1, y1, r.z, .003, r.mat === 'walnut' && r.type === 'wardrobe' ? { grain: 'y' } : {});
    HANDLE[r.type]?.(face, r);
    if (!r.hinge) { // a drawer: its box slides with the front
      const t = .012, l = (r.type === 'nightstand' || r.type === 'tvunit' || r.type === 'kitchen' || r.type === 'basin') ? S + .008 : S, p = a0 + l, q = a1 - l, back = c0 + .03, lip = r.z - r.T, y = y0 + .016, top = r.id === 'kitchen-9' ? .682 : y1 - (y1 - y0) * .28, m = r.mat === 'cabinet' ? 'cabinet' : 'walnut';
      for (const b of [[p, y, back, p + t, top, lip], [q - t, y, back, q, top, lip], [p + t, y, back, q - t, top, back + t], [p + t, y, back + t, q - t, y + .008, lip]]) inner.box(m, ...b, .002, { grain: 'z' });
      inner.at.multiply(move((p + q) / 2, y + .008, back + t)); FILL[r.id]?.(new Kit(inner, seed), q - p - 2 * t, top - y - .008, lip - back - t);
    } else {
      const t = fridge ? .024 : S, w = a1 - a0 - 2 * t, d = c1 - c0 - (fridge ? t : .008), base = move((a0 + a1) / 2, b0 + t, c0 + (fridge ? t : .008)); stuff.at.multiply(base); const k = new Kit(stuff, seed), h = b1 - b0 - 2 * t;
      k.shelf = y => { cases.at.copy(U).multiply(base); cases.box(r.mat, -w / 2, y, 0, w / 2, y + .016, d - .025, .002); };
      if (fridge) { k.glass = y => { stuff.box('glass', -w / 2, y, .03, w / 2, y + .006, d - .1, .001); stuff.box('steel', -w / 2, y - .002, d - .102, w / 2, y + .009, d - .094, .002); }; stuff.box('cold', -w * .3, h - .006, d * .5, w * .3, h, d * .5 + .03, .002); if (r.no) for (const s of [-1, 1]) stuff.box('cold', s * (w / 2 - .003) - .002, .3, .05, s * (w / 2 - .003) + .002, h - .12, .062, .0015); }
      FILL[r.id]?.(k, w, h, d);
      if (fridge) { const z = r.z - r.T; inner.tint = '#eef2f2'; inner.box('goods', x0 + .03, y0 + .03, z - .022, x1 - .03, y1 - .03, z + .002, .01, { seg: 2 }); inner.tint = '#9ba3a4'; for (const q of [[x0 + .012, y0 + .012, x0 + .028, y1 - .012], [x1 - .028, y0 + .012, x1 - .012, y1 - .012], [x0 + .028, y0 + .012, x1 - .028, y0 + .028], [x0 + .028, y1 - .028, x1 - .028, y1 - .012]]) inner.box('goods', q[0], q[1], z - .008, q[2], q[3], z + .002, .003);
        const rack = FILL[r.id + '-rack'], wide = x1 - x0 - .1; if (rack) { inner.at.multiply(move(0, y0 + .05, z - .022)).multiply(new THREE.Matrix4().makeRotationY(Math.PI)); const kr = new Kit(inner, seed + 1); // turned about, so that z runs away from the door
          kr.rackShelf = y => { inner.tint = '#e6ebeb'; inner.box('goods', -wide / 2, y, 0, wide / 2, y + .008, .09, .002); inner.box('goods', -wide / 2, y, .084, wide / 2, y + .07, .09, .002); for (const s of [-1, 1]) inner.box('goods', s * wide / 2 - .003, y, 0, s * wide / 2 + .003, y + .07, .09, .002); }; rack(kr, wide, y1 - y0 - .1); } }
    }
    const faces = Object.entries(face.geometries()).map(([mat, geo]) => mesh(g, geo, mat, 'face', r.id)), moving = Object.entries(inner.geometries()).map(([mat, geo]) => mesh(g, geo, mat, 'in', r.id)), things = Object.entries(stuff.geometries()).map(([mat, geo]) => mesh(still, geo, mat, 'in', r.id));
    const f = { ...r, own, g, meshes: [...faces, ...moving, ...things], size: new THREE.Box3() }; for (const m of faces) { m.geometry.computeBoundingBox(); f.size.union(m.geometry.boundingBox); }
    f.set = t => { const wide = r.wide * Math.PI / 180; if (r.hinge) g.rotation.y = r.hinge * wide * t; else g.position.z = r.pull * t; for (const m of faces) if (m.material.userData?.pose) m.material.userData.pose.value = t; for (const m of moving) m.visible = t > .002; still.visible = t > .002; }; f.set(0); out.fronts.push(f);
  }
  out.cases = Object.entries(cases.geometries()).map(([mat, geo]) => mesh(root, geo, mat, 'case', null)); return out;
}

// Every mesh with its own light, in a fixed order. The doors and drawer fronts have two places on the map: shut and open.
export const openLit = o => o.list.filter(m => !/glass|cold/.test(m.userData.mat)).map(m => [m, cut(m.geometry, false)]);
