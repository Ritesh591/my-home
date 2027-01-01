// The common area outside the flat: lift lobby, two lifts, the stair and the doors of the three other flats.
// Sizes come from plan.lobby. It is built apart from the home and has its own light maps, so neither disturbs the other.
import * as THREE from 'three';
import { Bag, softSolid } from './shapes.js';
import { cut } from './light.js';
import { plantUp } from './furnish.js';

const up = (b, y0, y1) => [b[0], y0, b[1], b[2], y1, b[3]];

// What stops a walker, and the steps they can climb.
export const lobbyBlocks = L => [...L.walls.map(w => w.box), L.stair.middle, ...L.solid, ...L.limits];
export function lobbyTreads(L) {
  const s = L.stair, h = s.rise / s.steps, out = [];
  for (let i = 0; i < s.steps - 1; i++) out.push({ box: [s.up[0], s.foot + i * s.going, s.up[1], s.foot + (i + 1) * s.going], y: h * (i + 1) });
  out.push({ box: [s.landing[0], s.landing[1], s.landing[2], s.landing[3]], y: s.rise }); return out;
}

// Signs share one picture. Each entry: [words, x, y, width, height] in the picture, 0 to 1.
const SIGNS = { '501': [0, 0, .25, .25], '502': [.25, 0, .25, .25], '503': [.5, 0, .25, .25], '504': [.75, 0, .25, .25], lift: [0, .25, .5, .25], floor: [.5, .25, .5, .75] };
export async function signPicture() {
  const c = document.createElement('canvas'); c.width = c.height = 1024; const g = c.getContext('2d');
  try { await Promise.all(['300 100px "Stick No Bills"', '400 100px "Stick No Bills"'].map(f => document.fonts.load(f, '0123456789 Block'))); } catch {}
  g.fillStyle = '#1b1a19'; g.fillRect(0, 0, 1024, 1024); g.textAlign = 'center'; g.textBaseline = 'middle';
  const put = (t, x, y, px, colour, w = 400) => { g.fillStyle = colour; g.font = `${w} ${px}px "Stick No Bills",sans-serif`; g.fillText(t, x, y); };
  ['501', '502', '503', '504'].forEach((t, i) => put(t, 128 + i * 256, 138, 168, '#e6c795'));
  put('5', 300, 392, 190, '#ffc58a'); g.fillStyle = '#ffc58a'; g.beginPath(); g.moveTo(170, 425); g.lineTo(205, 350); g.lineTo(240, 425); g.fill();
  put('5', 768, 590, 620, '#e6c795', 300); put('B Block', 768, 930, 104, '#e6c795', 300);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function sign(b, name, w, h) { // a picture on a plate, centred on the bag's own origin, facing +z
  const [u, v, a, c] = SIGNS[name]; b.put('sign', [-w / 2, -h / 2, 0, w / 2, -h / 2, 0, w / 2, h / 2, 0, -w / 2, h / 2, 0], [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], [0, 1, 2, 0, 2, 3], { move: false, map: [u, 1 - v - c, u + a, 1 - v - c, u + a, 1 - v, u, 1 - v] });
}
const FACE = { '+z': 0, '+x': Math.PI / 2, '-z': Math.PI, '-x': -Math.PI / 2 };
const stand = (b, x, y, z, face) => b.at.makeRotationY(FACE[face]).setPosition(x, y, z);

function liftDoor(b, L, l, y) { // origin: middle of the opening, on the face of the cladding
  stand(b, l.at[0], y, l.at[1], l.face); const w = l.width / 2, h = L.liftHead, f = .07, d = .2;
  b.box('black', -w, 0, -d, -w + f, h, .018, .004, { grain: 'y' }); b.box('black', w - f, 0, -d, w, h, .018, .004, { grain: 'y' }); b.box('black', -w + f, h - f, -d, w - f, h, .018, .004);
  b.box('black', -w + f, 2.1, -d, w - f, h - f, -.06, .003); b.box('brass', -w + f, 2.1, -.06, w - f, 2.112, -.05, .002);
  for (const s of [-1, 1]) b.box('steel', s < 0 ? -w + f : .002, .006, -.16, s < 0 ? -.002 : w - f, 2.1, -.13, .002, { grain: 'y' });
  b.box('steel', -w + f, -.02, -.2, w - f, .004, 0, .002); b.box('black', -w, 0, -.24, w, h, -.19, .002);
  const keep = b.at.clone(); b.at.multiply(new THREE.Matrix4().makeTranslation(0, 2.235, -.058)); sign(b, 'lift', .36, .18); b.at.copy(keep);
  const k = l.button; b.box('black', k - .045, .95, 0, k + .045, 1.2, .012, .003); for (const q of [1.03, 1.12]) { b.at.copy(keep).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(k, q, .01)); b.disc('steel', 0, 0, .008, 0, .018, .002); } b.at.identity();
}
function flatDoor(b, d, y) { // a shut walnut door with its number beside it
  stand(b, d.at[0], y, d.at[1], d.face); const w = d.width / 2, h = 2.1;
  b.box('black', -w - .045, 0, -.03, -w, h + .045, .012, .003, { grain: 'y' }); b.box('black', w, 0, -.03, w + .045, h + .045, .012, .003, { grain: 'y' }); b.box('black', -w, h, -.03, w, h + .045, .012, .003);
  b.box('walnut', -w + .003, .005, -.03, w - .003, h - .003, .002, .003, { grain: 'y' }); const s = d.handle; b.rod('steel', [s * (w - .07), .8, .045], [s * (w - .07), 1.3, .045], .011); for (const q of [.86, 1.24]) b.rod('steel', [s * (w - .07), q, 0], [s * (w - .07), q, .045], .007);
  const p = d.plate; stand(b, p.at[0], y + 1.55, p.at[1], p.face); b.box('black', -.11, -.11, 0, .11, .11, .012, .003); b.at.multiply(new THREE.Matrix4().makeTranslation(0, 0, .0125)); sign(b, d.no, .2, .2); b.at.identity();
}
// One flight. It climbs from z0 at height y0 in direction s (+1 or -1 along z).
function flight(b, [x0, x1], z0, y0, s, S) {
  const h = S.rise / S.steps, n = S.steps - 1, g = S.going;
  for (let i = 0; i < n; i++) { const a = z0 + s * i * g, c = a + s * g, t = y0 + h * (i + 1), lo = Math.min(a - s * .018, c), hi = Math.max(a - s * .018, c);
    b.box('tread', x0, t - .03, lo, x1, t, hi, .004); b.box('tread', x0, t - h, Math.min(a, a + s * .02), x1, t - .03, Math.max(a, a + s * .02), .001);
    const e = a + s * .03; b.box('black', x0 + .05, t - .002, Math.min(e, e + s * .025), x1 - .05, t + .0012, Math.max(e, e + s * .025), .001); }
  const e = z0 + s * n * g; b.box('tread', x0, y0 + S.rise - h, Math.min(e, e + s * .02), x1, y0 + S.rise - .03, Math.max(e, e + s * .02), .001);
  // the sloping slab under the steps
  const len = Math.hypot(n * g, n * h), tilt = Math.atan2(n * h, n * g), nx = Math.sin(tilt), m = b.at.clone();
  b.at.makeRotationX(-s * tilt).setPosition(0, y0 + n * h / 2 - .09, (z0 + e) / 2 + s * .02 + s * nx * .04); b.box('paint', x0, -.07, -len / 2 - .05, x1, .07, len / 2 + .05, .003); b.at.copy(m);
}
function rail(b, x, side, z0, y0, s, S, light) { // walnut handrail on the middle wall, with light under it
  const h = S.rise / S.steps, n = S.steps - 1, e = z0 + s * n * S.going, a = [x + side * .07, y0 + h + .88, z0], c = [x + side * .07, y0 + S.rise + .88, e]; b.rod('walnut', a, c, .024);
  for (const t of [.08, .5, .92]) { const p = a.map((v, i) => v + (c[i] - v) * t); b.rod('black', [x, p[1] - .06, p[2]], [p[0], p[1] - .02, p[2]], .007); }
  if (light) b.rod('led', [x + side * .03, a[1] - .035, a[2] + s * .06], [x + side * .03, c[1] - .035, c[2] - s * .06], .008);
}

export function buildLobby(plan, M) {
  const L = plan.lobby, S = L.stair, H = plan.heights.ceiling, F = S.rise * 2, root = new THREE.Group(), meshes = [], groups = {};
  const bags = { base: new Bag(), upper: new Bag(), lower: new Bag() }, { base, upper, lower } = bags, ceil = H;
  const inBox = (b, x, z) => x > b[0] && x < b[2] && z > b[1] && z < b[3];
  const clad = ([x, , z], n) => { for (const c of L.cladding) if (inBox([c.box[0] - .002, c.box[1] - .002, c.box[2] + .002, c.box[3] + .002], x, z) && Math.abs(n[1]) < .5) return 'clad ' + c.id; return 'paint'; };
  const holes = L.lifts.map(l => l.hole), win = S.windows;
  // Walls: this floor, then the stair shaft above and below, then a plain copy of the next floor, which is only seen from the landing.
  const shaft = [...L.walls.filter(w => w.shaft).map(w => w.box), S.middle], cutsAt = y => holes.map(h => up(h, y, y + L.liftHead)), glassCut = win.map(w => [w[0], w[1], S.end - .01, w[2], w[3], S.end + .3]);
  const skin = [...L.walls.map(w => w.box), ...L.cladding.map(c => c.box), S.middle];
  softSolid(base, skin.map(w => up(w, 0, ceil)), [...cutsAt(0), ...glassCut], { r: .005, flat: [0, ceil], pick: clad });
  softSolid(upper, [...shaft.map(w => up(w, ceil, F * 2 + .05)), ...[...skin.filter(w => !shaft.includes(w)), ...L.above.walls].map(w => up(w, F, F + ceil))], [...cutsAt(F), ...glassCut], { r: .004, flat: [ceil, F, F + ceil], pick: clad });
  softSolid(lower, [...shaft.map(w => up(w, -F - .1, 0)), up([S.landing[0], S.foot - .15, S.landing[2], S.foot - .02], -F - .1, -.16)], glassCut, { r: .004, flat: [0], pick: () => 'paint' });
  // Floors and ceilings
  const at = (x, z) => 'lobby ' + (L.floors.find(f => inBox(f.area, x, z))?.id ?? 'hall'), slab = L.floors.map(f => f.area), lid = [...slab];
  const floorBag = new Bag(); softSolid(floorBag, slab.map(b => up(b, -.15, 0)), [], { r: .003, flat: [0], split: slab, pick: ([x, , z], n) => n[1] > .5 ? at(x, z) : 'paint' });
  softSolid(upper, lid.map(b => up(b, H, F)), [], { r: .003, flat: [H, F], split: slab, pick: (p, n) => n[1] > .5 ? 'tread' : 'paint' });
  upper.box('tread', L.above.area[0], F + .002, L.above.area[1], L.above.area[2], F + .01, L.above.area[3], .001);
  softSolid(upper, [...lid, L.above.area].map(b => up(b, F + H, F + H + .1)), [], { r: .003, flat: [F + H], pick: () => 'paint' });
  // Brass strips: where the flat's own floor ends, and where the stair begins
  for (const [x0, z0, x1, z1] of L.strips) base.box('brass', x0, -.004, z0, x1, .0015, z1, .0008);
  // Lifts and doors, here and one floor up
  for (const l of L.lifts) { liftDoor(base, L, l, 0); liftDoor(upper, L, l, F); } for (const d of L.doors) flatDoor(base, d, 0);
  { const p = L.own; stand(base, p.at[0], 1.55, p.at[1], p.face); base.box('black', -.11, -.11, 0, .11, .11, .012, .003); base.at.multiply(new THREE.Matrix4().makeTranslation(0, 0, .0125)); sign(base, '502', .2, .2); base.at.identity(); }
  // Stair
  flight(base, S.up, S.foot, 0, 1, S); flight(upper, S.down, S.landing[1], S.rise, -1, S); flight(upper, S.up, S.foot, F, 1, S); flight(upper, S.down, S.landing[1], F + S.rise, -1, S); flight(lower, S.down, S.landing[1], -S.rise, -1, S); flight(lower, S.up, S.foot, -F, 1, S);
  for (const [b, y] of [[base, S.rise], [upper, F + S.rise], [lower, -S.rise]]) { const q = S.landing; b.box('tread', q[0], y - .03, q[1], q[2], y, q[3], .002); b.box('paint', q[0], y - .18, q[1], q[2], y - .03, q[3], .002); }
  rail(base, S.middle[2], 1, S.foot, 0, 1, S, true); rail(upper, S.middle[0], -1, S.landing[1], S.rise, -1, S, true); rail(lower, S.middle[0], -1, S.landing[1], -S.rise, -1, S, true);
  for (const [x0, y0, x1, y1] of win) { const b = y0 < 0 ? lower : upper, z = S.end + .06, f = .05, n = 3, w = (x1 - x0) / n, bar = (a, c, d, e) => b.box('black', a, c, z - .03, d, e, z + .03, .003); bar(x0, y0, x1, y0 + f); bar(x0, y1 - f, x1, y1); for (let i = 0; i <= n; i++) { const c = Math.min(x1 - f, Math.max(x0, x0 + i * w - f / 2)); bar(c, y0 + f, c + f, y1 - f); } b.box('glass', x0 + .01, y0 + .01, z - .004, x1 - .01, y1 - .01, z + .004, .001); }
  // The walnut raft under the ceiling, lit from above, and the small lamps
  const spot = (b, x, y, z) => { b.disc('black', x, y - .004, y + .03, z, .062, .002); b.disc('spot', x, y - .006, y - .0045, z, .043, .0004); };
  for (const y of [0, F]) { const [x0, z0, x1, z1] = L.raft; upper.box('walnut', x0, y + 2.72, z0, x1, y + 2.765, z1, .004); for (const z of [z0 + .07, z1 - .07]) upper.box('led', x0 + .07, y + 2.766, z - .012, x1 - .07, y + 2.782, z + .012, .002); for (const x of [x0 + .07, x1 - .07]) upper.box('led', x - .012, y + 2.766, z0 + .1, x + .012, y + 2.782, z1 - .1, .002);
    for (let i = 0; i < 5; i++) spot(upper, x0 + (x1 - x0) * (i + .5) / 5, y + 2.72, (z0 + z1) / 2); }
  for (const [x, z] of L.lamps) spot(upper, x, H, z); for (const y of [S.rise, F + S.rise, -S.rise]) for (const x of [S.down, S.up]) spot(y > F ? upper : y > 0 ? upper : base, (x[0] + x[1]) / 2, y + F - .18, (S.landing[1] + S.landing[3]) / 2);
  // End wall: walnut slats, the floor number, a bench and two plants
  { const e = L.end, [z0, z1] = e.z, x = e.x, n = Math.round((z1 - z0) / .062), p = (z1 - z0) / n; base.box('black', x - .008, 0, z0, x, ceil, z1, .001); for (let i = 0; i < n; i++) base.box('walnut', x - .042, .0, z0 + (i + .18) * p, x - .007, ceil, z0 + (i + .82) * p, .004, { grain: 'y' });
    const m = (z0 + z1) / 2; stand(base, x - .043, 1.72, m, '-x'); base.box('black', -.36, -.54, 0, .36, .54, .016, .003); base.at.multiply(new THREE.Matrix4().makeTranslation(0, 0, .0165)); sign(base, 'floor', .7, 1.05); base.at.identity();
    const [b0, b1, b2, b3] = e.bench; base.box('tread', b0, .36, b1, b2, .41, b3, .004); base.box('black', b0 + .05, 0, b1 + .18, b2 - .05, .36, b1 + .21, .003); base.box('black', b0 + .05, 0, b3 - .21, b2 - .05, .36, b3 - .18, .003); base.box('olive', b0 + .02, .41, b1 + .04, b2 - .02, .47, b3 - .04, .022); }
  for (const p of L.pots) base.turn('pot', p.at[0], 0, p.at[1], [[0, 0], [p.r * .72, 0], [p.r * .78, .02], [p.r, p.h - .01], [p.r - .006, p.h], [p.r - .025, p.h], [p.r - .03, p.h - .05], [0, p.h - .05]], { n: 40 });

  const wanted = { base: .035, floor: .03, upper: .09, lower: .07 };
  for (const [name, bag] of Object.entries({ ...bags, floor: floorBag })) { const g = groups[name] = new THREE.Group(); root.add(g);
    for (const [mat, geo] of Object.entries(bag.geometries())) { const m = new THREE.Mesh(geo, M[mat]); m.name = name === 'upper' ? 'ceiling' : 'lobby ' + name; m.userData = { mat, res: wanted[name], plain: name === 'floor' || name === 'lower', lamp: mat === 'led' || mat === 'spot' }; const own = !/^(glass|led|spot)$/.test(mat); m.castShadow = own; m.receiveShadow = own; g.add(m); meshes.push(m); } }
  return { root, groups, meshes };
}
// Real leaves in the pots
export function lobbyPlants(plan, mat) {
  const g = new THREE.Group(); for (const p of plan.lobby.pots) { const k = plantUp({ planting: { z: p.at[1], outer: p.room[1], inner: p.room[3], beds: [{ box: [p.room[0], 0, p.room[2], 0], bare: true, plants: p.plants.map(([kind, h]) => [kind, p.at[0], h]) }] } }, mat); k.position.y = p.h - .05; k.traverse(o => { o.userData.plain = true; }); g.add(k); } return g;
}
// Everything in the lobby that has a place on its light map, in a fixed order.
export const lobbyLit = lobby => lobby.meshes.filter(m => !/^(glass|led|spot)$/.test(m.userData.mat)).map(m => [m, cut(m.geometry, m.userData.mat === 'paint' || /^(clad|lobby)/.test(m.userData.mat), 8)]);
