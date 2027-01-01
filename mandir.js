// The TV wall: a home temple and a floating TV console made as one piece. Sizes and place come from plan.mandir.
// It is built apart from the home and has its own small light map.
import * as THREE from 'three';
import { Bag } from './shapes.js';
import { cut } from './light.js';

// The sign Om, from the font Tiro Devanagari Hindi (SIL Open Font License), one unit high
const OM = 'M0.387,-0.363Q0.361,-0.363,0.329,-0.352Q0.298,-0.342,0.264,-0.31Q0.23,-0.279,0.195,-0.22Q0.173,-0.239,0.148,-0.251Q0.123,-0.263,0.09,-0.263Q0.063,-0.263,0.033,-0.253Q0.004,-0.242,-0.018,-0.229L-0.023,-0.231Q-0.009,-0.27,-0.009,-0.305Q-0.009,-0.361,-0.036,-0.405Q-0.063,-0.45,-0.11,-0.475Q-0.157,-0.5,-0.217,-0.5Q-0.3,-0.5,-0.362,-0.456Q-0.425,-0.412,-0.474,-0.34Q-0.524,-0.268,-0.569,-0.181L-0.521,-0.153Q-0.499,-0.195,-0.473,-0.239Q-0.447,-0.283,-0.416,-0.322Q-0.384,-0.361,-0.345,-0.384Q-0.307,-0.408,-0.259,-0.408Q-0.216,-0.408,-0.18,-0.388Q-0.143,-0.368,-0.12,-0.333Q-0.097,-0.298,-0.097,-0.253Q-0.097,-0.198,-0.128,-0.173Q-0.158,-0.148,-0.2,-0.148Q-0.235,-0.148,-0.273,-0.163Q-0.31,-0.177,-0.339,-0.191L-0.393,-0.099Q-0.359,-0.08,-0.318,-0.065Q-0.278,-0.05,-0.235,-0.05Q-0.23,-0.05,-0.224,-0.05Q-0.19,-0.026,-0.172,0.006Q-0.155,0.038,-0.155,0.07Q-0.155,0.106,-0.176,0.129Q-0.197,0.152,-0.241,0.152Q-0.279,0.152,-0.334,0.135Q-0.388,0.118,-0.44,0.085L-0.495,0.18Q-0.44,0.212,-0.384,0.227Q-0.328,0.242,-0.286,0.242Q-0.227,0.242,-0.187,0.217Q-0.146,0.191,-0.121,0.151Q-0.095,0.111,-0.084,0.069Q-0.072,0.028,-0.072,-0.005Q-0.072,-0.024,-0.078,-0.048Q-0.084,-0.073,-0.108,-0.099Q-0.08,-0.133,-0.046,-0.156Q-0.013,-0.178,0.03,-0.178Q0.074,-0.178,0.106,-0.155Q0.137,-0.132,0.163,-0.098Q0.19,-0.064,0.217,-0.031Q0.244,0.003,0.278,0.026Q0.313,0.049,0.363,0.049Q0.416,0.049,0.463,0.021Q0.51,-0.008,0.54,-0.057Q0.569,-0.107,0.569,-0.172Q0.569,-0.23,0.545,-0.273Q0.52,-0.315,0.479,-0.339Q0.438,-0.363,0.387,-0.363ZM-0.137,0.383L-0.094,0.406Q-0.05,0.324,-0.005,0.291Q0.04,0.258,0.082,0.258Q0.124,0.258,0.157,0.283Q0.19,0.309,0.213,0.347Q0.236,0.384,0.249,0.418L0.335,0.352Q0.3,0.256,0.239,0.216Q0.178,0.176,0.114,0.176Q0.03,0.176,-0.032,0.233Q-0.094,0.29,-0.137,0.383ZM0.232,-0.177Q0.254,-0.227,0.29,-0.249Q0.325,-0.27,0.353,-0.27Q0.382,-0.27,0.414,-0.253Q0.446,-0.235,0.469,-0.201Q0.491,-0.167,0.491,-0.121Q0.491,-0.08,0.469,-0.054Q0.447,-0.028,0.405,-0.028Q0.364,-0.028,0.335,-0.051Q0.307,-0.074,0.282,-0.109Q0.258,-0.143,0.232,-0.177ZM0.078,0.5L0.16,0.418L0.078,0.339L-0.003,0.418Z';
function outlines(text) { const p = new THREE.ShapePath(); for (const [, op, rest] of text.matchAll(/([MLQCZ])([^MLQCZ]*)/g)) { const v = rest.trim().split(',').map(Number); if (op === 'M') p.moveTo(...v); if (op === 'L') p.lineTo(...v); if (op === 'Q') p.quadraticCurveTo(...v); if (op === 'C') p.bezierCurveTo(...v); } return p.toShapes(); }
// A flat cut-out with a thickness
function plate(b, mat, shapes, scale, depth, x, y, z, bevel = .002, curveSegments = 10) {
  const g = new THREE.ExtrudeGeometry(shapes, { depth: depth / scale, bevelEnabled: bevel > 0, bevelSize: bevel / scale, bevelThickness: bevel / scale, bevelSegments: 1, curveSegments }), p = [...g.attributes.position.array];
  b.put(mat, p, [...g.attributes.normal.array], Array.from({ length: p.length / 3 }, (_, i) => i), { grain: 'y', matrix: new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion(), new THREE.Vector3(scale, scale, scale)) });
}
// A bent board: follows a path of [x, y, nx, ny] (n points outwards), t thick, from z0 (wall) to z1 (front). Smooth round the bends, the grain runs along.
function band(b, mat, path, t, z0, z1, c = .003) {
  const P = [], N = [], I = [], map = [], run = [0]; path.forEach((p, i) => i && run.push(run[i - 1] + Math.hypot(p[0] - path[i - 1][0], p[1] - path[i - 1][1])));
  const ring = [[0, z0], [0, z1 - c], [-c, z1], [-t + c, z1], [-t, z1 - c], [-t, z0], [0, z0]], n = [[1, 0], [.7071, .7071], [0, 1], [-.7071, .7071], [-1, 0], [0, -1]]; let w = 0;
  n.forEach(([a, k], s) => { const len = Math.hypot(ring[s + 1][0] - ring[s][0], ring[s + 1][1] - ring[s][1]); path.forEach(([x, y, nx, ny], i) => { const q = P.length / 3; for (const e of [s, s + 1]) { P.push(x + nx * ring[e][0], y + ny * ring[e][0], ring[e][1]); N.push(nx * a, ny * a, k); map.push(run[i], w + (e - s) * len); } if (!i) return;
      const v = j => [0, 1, 2].map(d => P[j * 3 + d]), [A, B, C] = [v(q - 2), v(q - 1), v(q)], u = B.map((m, d) => m - A[d]), g = C.map((m, d) => m - A[d]), X = [u[1] * g[2] - u[2] * g[1], u[2] * g[0] - u[0] * g[2], u[0] * g[1] - u[1] * g[0]], ok = X[0] * N[q * 3] + X[1] * N[q * 3 + 1] + X[2] * N[q * 3 + 2] > 0;
      I.push(...(ok ? [q - 2, q - 1, q, q - 1, q + 1, q] : [q - 2, q, q - 1, q - 1, q, q + 1])); }); w += len; });
  b.put(mat, P, N, I, { map });
}
const arch = (r, y0, y1, n = 40) => { const a = [[-r, y0, -1, 0]]; for (let i = 0; i <= n; i++) { const q = Math.PI * (1 - i / n), c = Math.cos(q), s = Math.sin(q); a.push([r * c, y1 + r * s, c, s]); } a.push([r, y0, 1, 0]); return a; };
const archShape = (r, y0, y1) => { const s = new THREE.Shape(); s.moveTo(-r, y0); s.lineTo(r, y0); s.lineTo(r, y1); s.absarc(0, y1, r, 0, Math.PI, false); s.lineTo(-r, y0); return s; };
// Fluted wood: soft upright waves, 28 mm each
function flute(b, x0, y0, x1, y1, z) {
  const k = Math.round((x1 - x0) / .028), p = (x1 - x0) / k, a = .0035, P = [], N = [], I = [], map = []; for (let i = 0; i <= k * 10; i++) { const x = x0 + i * p / 10, w = 2 * Math.PI * (x - x0) / p, s = a * 2 * Math.PI / p * Math.sin(w), l = Math.hypot(s, 1); for (const y of [y0, y1]) { P.push(x, y, z - a * Math.cos(w)); N.push(s * -1 / l, 0, 1 / l); map.push(y, x); } if (i) { const q = i * 2; I.push(q - 2, q, q - 1, q, q + 1, q - 1); } }
  b.put('flute', P, N, I, { map });
}

export function buildMandir(plan, M) {
  const q = plan.mandir, b = new Bag(), root = new THREE.Group(), meshes = [], place = x => b.at.makeRotationY(Math.PI).setPosition(x, 0, q.wall); // x to the viewer's right, z out into the room
  const ball = (mat, x, y, z, r) => b.turn(mat, x, y, z, [[0, -r], [r * .7, -r * .7], [r, 0], [r * .7, r * .7], [0, r]], { n: 9 });
  const knob = (x, y, z) => { const m = b.at.clone(); b.at.multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(x, y, z)); b.turn('brass', 0, 0, 0, [[.011, 0], [.012, .002], [.005, .005], [.005, .012], [.011, .017], [.013, .022], [.01, .027], [0, .029]], { n: 18 }); b.at.copy(m); };

  // ---- Temple
  place(q.at); const W = q.width / 2, D = q.depth, F = D - .02, top = q.shelf, ys = q.height - W, inner = W - .045;
  b.box('black', -W + .02, 0, .01, W - .02, .06, D - .06, .002); b.box('walnut', -W, .06, 0, W, top - .035, F, .003, { grain: 'y' });
  // two doors with a brass arch let in, a deep and a shallow drawer, and a pull-out tray for the aarti
  for (const s of [-1, 1]) { const a = s < 0 ? -W + .004 : .0015, c = s < 0 ? -.0015 : W - .004, m = (a + c) / 2; b.box('walnut', a, .066, F, c, .398, D, .002, { grain: 'y' }); const at = b.at.clone(); b.at.multiply(new THREE.Matrix4().makeTranslation(m, 0, 0)); band(b, 'brass', arch(.125, .1, .235, 24), .0035, D - .003, D + .0014, .0005); b.at.copy(at); knob(s * .03, .285, D); }
  b.box('brass', -W + .004, .3995, F, W - .004, .4025, D - .002, .0005);
  for (const [y0, y1] of [[.405, .583], [.589, .697]]) { b.box('walnut', -W + .004, y0, F, W - .004, y1, D - .008, .001); flute(b, -W + .006, y0 + .002, W - .006, y1 - .002, D - .0035); knob(0, (y0 + y1) / 2, D - .002); }
  b.box('walnut', -W + .004, .703, F, W - .004, top - .038, D, .002); b.box('brass', -.07, .727, D - .001, .07, .735, D + .012, .002);
  b.box('tread', -W - .006, top - .035, 0, W + .006, top, D + .008, .004);
  // the arch, a pale back, and a marble panel that stands off it with light behind its edge
  band(b, 'walnut', arch(W, top, ys), .045, 0, .34); plate(b, 'ivory', [archShape(inner + .004, top, ys)], 1, .005, 0, 0, .002, 0, 24);
  const pw = .215, py = ys - .05, lip = .047; plate(b, 'tread', [archShape(pw, top, py)], 1, .012, 0, 0, lip, .001, 24); band(b, 'brass', arch(pw + .004, top, py), .004, lip - .002, lip + .0165, .0006); band(b, 'led', arch(pw - .02, top + .02, py, 24), .008, .018, .026, .001);
  // scalloped front with pierced petals
  { const R = inner + .002, s = new THREE.Shape(), foil = a => .226 + .024 * Math.abs(Math.sin(9 * a)); s.moveTo(R, ys - .1); s.absarc(0, ys, R, 0, Math.PI, false); s.lineTo(-R, ys - .1); s.quadraticCurveTo(-.3, ys - .02, -.226, ys); for (let i = 1; i < 90; i++) { const a = Math.PI * (1 - i / 90), r = foil(a); s.lineTo(r * Math.cos(a), ys + r * Math.sin(a)); } s.lineTo(.226, ys); s.quadraticCurveTo(.3, ys - .02, R, ys - .1);
    const n = 15; for (let i = 0; i < n; i++) { const a = Math.PI * (i + .5) / n, c = Math.cos(a), d = Math.sin(a), at = (r, w) => [r * c - w * d, ys + r * d + w * c], h = new THREE.Path(); h.moveTo(...at(.264, 0)); h.quadraticCurveTo(...at(.29, .021), ...at(.318, 0)); h.quadraticCurveTo(...at(.29, -.021), ...at(.264, 0)); s.holes.push(h); if (i) { const e = Math.PI * i / n, o = new THREE.Path(); o.absarc(.302 * Math.cos(e), ys + .302 * Math.sin(e), .0065, 0, 2 * Math.PI, true); s.holes.push(o); } }
    plate(b, 'walnut', [s], 1, .012, 0, 0, .316, .0012, 6); }
  plate(b, 'brass', outlines(OM), .19, .007, 0, py + .015, lip + .0125, .0012);
  // lotuses on stems
  const petal = (a, h, w) => { const s = new THREE.Shape(), t = (u, v) => [u * Math.cos(a) + v * Math.sin(a), -u * Math.sin(a) + v * Math.cos(a)]; s.moveTo(0, 0); s.quadraticCurveTo(...t(w, h * .5), ...t(0, h)); s.quadraticCurveTo(...t(-w, h * .5), 0, 0); return s; };
  for (const [x, y, k] of [[-.155, 1.26, 1], [.155, 1.26, 1], [-.1, 1.1, .8], [.1, 1.1, .8]]) { [[-1.25, .6], [1.25, .6], [-.62, .85], [.62, .85], [0, 1]].forEach(([a, h], i) => plate(b, 'brass', [petal(a, .062 * h, .026 * h)], k, .0015, x, y, lip + .02 + (i >> 1) * .0022, .0005, 6)); b.rod('brass', [x, top, lip + .022], [x, y + .004, lip + .022], .0022); }
  // two marble steps for the idols, side shelves for photos and small idols
  b.box('tread', -.27, top, lip + .018, .27, top + .055, .235, .004); b.box('tread', -.19, top + .055, lip + .018, .19, top + .105, .168, .004); b.box('brass', -.271, top + .043, .23, .271, top + .048, .2362, .001);
  for (const s of [-1, 1]) for (const y of [1.15, 1.42]) b.box('tread', s < 0 ? -inner - .002 : pw + .012, y, .008, s < 0 ? -pw - .012 : inner + .002, y + .014, .17, .002);
  // kalash, diyas, flowers, bells, plate
  { const y = top + .105, z = .118; b.turn('brass', 0, y, z, [[0, 0], [.031, 0], [.026, .008], [.047, .035], [.055, .06], [.045, .086], [.029, .098], [.038, .11], [.035, .112], [0, .108]], { n: 26 }); for (let i = 0; i < 6; i++) { const m = b.at.clone(); b.at.multiply(new THREE.Matrix4().makeRotationY(i * 1.047).setPosition(0, y + .108, z)); b.turn('leaf', 0, 0, .035, [[0, 0], [.011, .01], [.012, .027], [.005, .048], [0, .057]], { n: 8, sz: .25 }); b.at.copy(m); } b.turn('coconut', 0, y + .112, z, [[0, 0], [.023, .01], [.03, .031], [.023, .054], [.007, .074], [0, .08]], { n: 16 }); }
  for (const s of [-1, 1]) { const x = s * .25, z = .3; b.turn('brass', x, top, z, [[0, 0], [.034, 0], [.036, .004], [.012, .012], [.009, .05], [.014, .056], [.04, .068], [.044, .08], [.04, .08], [.012, .07], [0, .07]], { n: 22 }); b.turn('flame', x, top + .073, z, [[0, 0], [.0055, .008], [.0065, .015], [.004, .027], [0, .042]], { n: 10 });
    b.rod('brass', [s * .275, ys - .03, .31], [s * .275, ys - .15, .31], .0016); b.turn('brass', s * .275, ys - .215, .31, [[.027, 0], [.024, .007], [.019, .027], [.016, .047], [.009, .06], [0, .064]], { n: 18 }); ball('brass', s * .275, ys - .218, .31, .006);
    b.turn('brass', s * .28, 1.164, .095, [[0, 0], [.018, 0], [.016, .005], [.027, .022], [.03, .034], [.022, .046], [.027, .052], [.024, .052], [0, .05]], { n: 20 }); for (let i = 0; i < 4; i++) ball('marigold', s * (.212 + .016 * (i % 2)), top + .071, .1 + i * .032, .017); }
  b.turn('brass', 0, top, .318, [[0, 0], [.058, 0], [.072, .01], [.07, .011], [.057, .003], [0, .003]], { n: 32 }); for (let i = 0; i < 7; i++) ball('marigold', i ? .03 * Math.cos(i * 1.047) : 0, top + .017, .318 + (i ? .03 * Math.sin(i * 1.047) : 0), .0145);
  b.disc('spot', 0, q.height - .0475, q.height - .046, .2, .026, .0003);

  // ---- Console: a long board bent round at its free end, floating, with light under it
  const k = q.console; place(k.at); const L = k.width / 2, y0 = k.low, y1 = k.high, r = (y1 - y0) / 2, ym = (y0 + y1) / 2, C = k.depth, t = .02, e = -L + r;
  const path = [[L, y0, 0, -1]]; for (let i = 0; i <= 28; i++) { const a = -Math.PI / 2 - Math.PI * i / 28; path.push([e + r * Math.cos(a), ym + r * Math.sin(a), Math.cos(a), Math.sin(a)]); } path.push([L, y1, 0, 1]); band(b, 'walnut', path, t, .004, C);
  const end = (x1, g) => { const s = new THREE.Shape(), R = r - t - g; s.moveTo(x1, ym - R); s.lineTo(x1, ym + R); s.lineTo(e, ym + R); s.absarc(e, ym, R, Math.PI / 2, 1.5 * Math.PI, false); s.lineTo(x1, ym - R); return s; };
  const d0 = -.262, d1 = .205; plate(b, 'walnut', [end(L - .001, -.002)], 1, .01, 0, 0, .006, 0, 20); plate(b, 'walnut', [end(d0, .004)], 1, .016, 0, 0, C - .034, .0015, 24); // back, round-ended door
  for (const [a, c] of [[y0 + t + .004, ym - .006], [ym + .006, y1 - t - .004]]) { b.box('walnut', d0 + .0055, a, C - .034, d1 - .0055, c, C - .0155, .002); } b.box('black', d0, y0 + t, C - .05, d1, y1 - t, C - .036, .001);
  b.box('brass', d0 - .075, ym - .05, C - .018, d0 - .067, ym + .05, C - .006, .002); for (const y of [ym - .022, y1 - t - .028]) b.box('brass', -.09, y, C - .017, .032, y + .008, C - .006, .002);
  b.box('walnut', d1, y0 + t - .001, .01, d1 + .016, y1 - t + .001, C - .012, .001, { grain: 'y' }); b.box('walnut', d1 + .016, ym - .007, .01, L - .0005, ym + .007, C - .03, .001);
  b.box('olive', d1 + .09, ym + .007, .11, d1 + .3, ym + .034, .27, .003); b.box('ivory', d1 + .1, ym + .034, .12, d1 + .29, ym + .056, .265, .003); b.box('black', d1 + .07, y0 + t, .08, d1 + .36, y0 + t + .045, .28, .004);
  b.box('under', e, y0 - .009, .05, L - .03, y0 - .001, .066, .001);
  // fluted strip, television, sound bar, vase
  b.box('walnut', -L + .012, y1, .001, L, y1 + .2, .011, .001); flute(b, -L + .014, y1 + .001, L - .001, y1 + .198, .0155); b.box('brass', -L + .012, y1 + .2, .001, L, y1 + .205, .021, .001);
  const v = k.tv, V = v.width / 2; b.box('black', -V, v.low, .012, V, v.low + v.height, .05, .004); b.box('screen', -V + .007, v.low + .009, .046, V - .007, v.low + v.height - .007, .0515, .002);
  b.box('black', -.4, y1, .13, .4, y1 + .055, .205, .012, { seg: 3 }); b.turn('ceramic', -L + .15, y1, .2, [[0, 0], [.045, 0], [.072, .035], [.078, .07], [.064, .11], [.03, .135], [.026, .15], [.031, .157], [.026, .157], [.02, .14], [0, .1]], { n: 32 });

  const res = { walnut: .014, flute: .006, tread: .012, ivory: .01, brass: .012, black: .03, screen: .03, ceramic: .015, marigold: .015, leaf: .015, coconut: .015, olive: .02 };
  for (const [mat, geo] of Object.entries(b.geometries())) { const m = new THREE.Mesh(geo, M[mat]), lamp = LAMP.test(mat); m.name = 'mandir'; m.userData = { mat, res: res[mat] }; m.castShadow = m.receiveShadow = !lamp; root.add(m); meshes.push(m); }
  return { root, meshes };
}
const LAMP = /^(led|spot|flame|under)$/;
export const mandirLit = t => t.meshes.filter(m => !LAMP.test(m.userData.mat)).map(m => [m, cut(m.geometry, true, 8)]);
