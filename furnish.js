// Builds each piece in the plan's furniture list. Local axes: x to its left and right, y up, front towards +z, origin at the middle of its footprint.
import * as THREE from 'three';
import { softSolid } from './shapes.js';

const TURN = { '+z': 0, '+x': 90, '-z': 180, '-x': -90 };
const place = (x, y, z, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(1, 1, 1));
const wave = (x, y, z, k) => Math.sin(x * 7 + z * 3.1 + k) * .5 + Math.sin(x * 3.3 - z * 9 + k * 2.1) * .35 + Math.sin(x * 15 + z * 12 + k * .7) * .2;

function lamp(b, x, y, z) { b.disc('black', x, y, y + .012, z, .06, .003); b.turn('ceramic', x, y + .01, z, [[.0, 0], [.045, 0], [.062, .03], [.066, .08], [.045, .14], [.014, .17], [.01, .2], [0, .2]]); b.turn('cotton', x, y + .19, z, [[.105, 0], [.108, .002], [.088, .17], [.085, .172], [.083, .168], [.103, .004], [.105, 0]], { n: 36 }); }
const legs = (b, mat, x, z, h, s = .012) => { for (const i of [-1, 1]) for (const k of [-1, 1]) b.box(mat, i * x - s, 0, k * z - s, i * x + s, h, k * z + s, .003, { grain: 'y' }); };

const make = {
  sofa(b, W, D, f) {
    const n = f.seats, arm = .15, back = .2, w = (W - 2 * arm) / n, x0 = -W / 2, z0 = -D / 2, z1 = D / 2; legs(b, 'walnut', W / 2 - .07, D / 2 - .07, .1, .02);
    b.box('linen', x0 + .01, .09, z0 + .01, -x0 - .01, .27, z1 - .02, .025); b.box('linen', x0, .1, z0, x0 + arm, .6, z1, .05, { seg: 5 }); b.box('linen', -x0 - arm, .1, z0, -x0, .6, z1, .05, { seg: 5 }); b.box('linen', x0 + arm - .02, .1, z0, -x0 - arm + .02, .72, z0 + back, .06, { seg: 5 });
    for (let i = 0; i < n; i++) { const a = x0 + arm + i * w + .004, c = a + w - .008, m = (a + c) / 2, puff = (x, y, z) => .014 * Math.max(0, 1 - ((x - m) / (w / 2)) ** 2) + .003 * wave(x, y, z, i);
      b.box('linen', a, .265, z0 + back - .01, c, .43, z1 - .005, .045, { seg: 4, fold: puff, cell: .06 }); b.box('linen', a, .425, z0 + back - .03, c, .82, z0 + back + .13, .06, { seg: 4, fold: (x, y, z) => puff(x, y, z) * 1.1, cell: .06 }); }
    const zc = z0 + back + .2; if (n === 1) return b.cushion('olive', .4, .4, .15, place(0, .625, zc, -.3));
    b.cushion('olive', .45, .45, .16, place(x0 + arm + .25, .645, zc, -.32, .25)); b.cushion('cotton', .42, .42, .15, place(x0 + arm + .52, .63, zc + .03, -.36, -.1)); b.cushion('olive', .45, .45, .16, place(-x0 - arm - .25, .645, zc, -.32, -.28));
  },
  armchair(b, W, D) { make.sofa(b, W, D, { seats: 1 }); },
  coffeetable(b, W, D) { const r = W / 2; b.disc('walnut', 0, .36, .395, 0, r, .008); b.turn('black', 0, 0, 0, [[r * .52, 0], [r * .55, .002], [r * .55, .012], [r * .52, .014], [r * .49, .012], [r * .49, .002], [r * .52, 0]], { n: 40 }); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + .6; b.rod('black', [Math.cos(a) * r * .52, .006, Math.sin(a) * r * .52], [Math.cos(a) * r * .72, .362, Math.sin(a) * r * .72], .008); }
    b.turn('ceramic', .1, .395, -.05, [[0, 0], [.05, 0], [.09, .025], [.115, .06], [.112, .062], [.086, .03], [.048, .008], [0, .006]]); b.box('cotton', -.2, .395, .02, .0, .415, .17, .004); b.box('linen', -.19, .415, .03, -.01, .43, .155, .004); },
  sidetable(b, W, D, f) { const r = W / 2; b.disc('walnut', 0, .5, .525, 0, r, .006); b.rod('black', [0, .01, 0], [0, .505, 0], .014); b.disc('black', 0, 0, .012, 0, r * .62, .004); if (f.lamp) lamp(b, 0, .525, 0); },
  rug(b, W, D) { b.box('wool', -W / 2, .001, -D / 2, W / 2, .013, D / 2, .006); },
  tvunit(b, W, D) {
    const x = W / 2, z = D / 2; b.box('walnut', -x, .18, -z, x, .5, z - .02, .004); const n = 3, w = W / n; for (let i = 0; i < n; i++) b.box('walnut', -x + i * w + .003, .19, z - .02, -x + (i + 1) * w - .003, .49, z, .003);
    b.box('walnut', -x + .12, .55, -z, x - .12, 1.75, -z + .02, .004); b.box('black', -.63, .78, -z + .02, .63, 1.5, -z + .055, .004); b.box('screen', -.622, .79, -z + .05, .622, 1.492, -z + .057, .002);
    for (const i of [-1, 1]) b.box('black', i * (x - .25) - .015, 0, -z + .04, i * (x - .25) + .015, .18, z - .06, .003); b.turn('ceramic', -x + .22, .5, -.02, [[0, 0], [.05, 0], [.07, .05], [.06, .13], [.03, .18], [.032, .2], [.028, .2], [.02, .17], [0, .1]]); },
  table(b, W, D) { const x = W / 2, z = D / 2; b.box('walnut', -x, .72, -z, x, .755, z, .005, { grain: 'z' }); for (const k of [-1, 1]) { const q = k * (z - .16); b.box('black', -x + .06, 0, q - .02, -x + .1, .72, q + .02, .003, { grain: 'y' }); b.box('black', x - .1, 0, q - .02, x - .06, .72, q + .02, .003, { grain: 'y' }); b.box('black', -x + .1, .68, q - .02, x - .1, .72, q + .02, .003); }
    b.box('linen', -.15, .755, -z + .2, .15, .758, z - .2, .0015, { grain: 'z' }); b.turn('ceramic', 0, .758, 0, [[0, 0], [.06, 0], [.12, .04], [.15, .085], [.146, .087], [.115, .045], [.055, .008], [0, .006]]); },
  chair(b, W, D) { const x = W / 2 - .03, z = D / 2 - .03; for (const i of [-1, 1]) { b.rod('walnut', [i * x, .0, z], [i * (x - .015), .44, z - .02], .014); b.rod('walnut', [i * x, .0, -z], [i * (x - .01), .84, -z + .02], .014); } b.box('walnut', -x, .405, -z, x, .435, z, .006, { seg: 2 }); b.box('linen', -W / 2 + .015, .43, -D / 2 + .03, W / 2 - .015, .48, D / 2 - .01, .022, { seg: 4 }); b.box('linen', -x + .005, .6, -z - .005, x - .005, .84, -z + .035, .018, { seg: 4 }); },
  fridge(b, W, D) { const x = W / 2, z = D / 2, h = 1.8; b.box('black', -x + .01, .02, -z, x - .01, h - .01, z - .06, .004); b.box('steel', -x, .04, z - .058, x, .7, z - .003, .008, { grain: 'y', seg: 3 }); b.box('steel', -x, .706, z - .058, x, h, z - .003, .008, { grain: 'y', seg: 3 }); for (const i of [-1, 1]) b.box('steel', i * x - (i > 0 ? .012 : 0), .03, -z, i * x + (i > 0 ? 0 : .012), h, z - .06, .003, { grain: 'y' }); b.box('steel', -x, h - .012, -z, x, h, z - .06, .003);
    for (const [a, c] of [[.4, .66], [.76, 1.3]]) b.rod('steel', [-x + .05, a, z + .02], [-x + .05, c, z + .02], .009); },
  kitchen(b, W, D, f, cx) {
    const x = W / 2, z = D / 2, L = v => -(v - cx), hob = f.hob.map(L).sort((p, q) => p - q), sink = f.sink.map(L).sort((p, q) => p - q);
    b.box('black', -x, 0, -z, x, .1, z - .07, .002); softSolid(b, [[-x, .1, -z, x, .86, z - .045]], [[sink[0] - .006, .68, -z + .1, sink[1] + .006, .9, z - .12]], { r: .002, pick: () => 'cabinet' });
    const n = 5, w = W / n; for (let i = 0; i < n; i++) { const a = -x + i * w + .002, c = a + w - .004; if (i === 1 || i === 3) { for (const [p, q] of [[.105, .35], [.354, .6], [.604, .85]]) { b.box('cabinet', a, p, z - .045, c, q, z - .025, .003); b.box('black', (a + c) / 2 - .09, q - .035, z - .025, (a + c) / 2 + .09, q - .025, z - .008, .003); } } else for (const [p, q, s] of [[a, (a + c) / 2 - .0015, 1], [(a + c) / 2 + .0015, c, -1]]) { b.box('cabinet', p, .105, z - .045, q, .85, z - .025, .003); const hx = s > 0 ? q - .035 : p + .035; b.box('black', hx - .005, .62, z - .025, hx + .005, .8, z - .008, .003); } }
    const s0 = sink[0], s1 = sink[1], a0 = -z + .11, a1 = z - .13; softSolid(b, [[-x, .86, -z, x, .89, z]], [[s0, .8, a0, s1, .95, a1]], { r: .004, pick: () => 'granite' }); b.box('granite', -x, .89, -z, x, .99, -z + .018, .003, { move: false });
    softSolid(b, [[s0 - .004, .69, a0 - .004, s1 + .004, .884, a1 + .004]], [[s0 + .003, .694, a0 + .003, s1 - .003, .95, a1 - .003]], { r: .001, pick: () => 'steel' }); b.disc('black', (s0 + s1) / 2, .694, .697, (a0 + a1) / 2, .035, .001);
    const tx = (s0 + s1) / 2, tz = -z + .06; b.disc('steel', tx, .89, .9, tz, .026, .002); b.rod('steel', [tx, .89, tz], [tx, 1.16, tz], .011); for (let i = 0; i < 6; i++) { const p = i / 6 * Math.PI, q = (i + 1) / 6 * Math.PI, r = .08; b.rod('steel', [tx, 1.155 + Math.sin(p) * r, tz + r - Math.cos(p) * r], [tx, 1.155 + Math.sin(q) * r, tz + r - Math.cos(q) * r], .0105); } b.rod('steel', [tx, 1.16, tz + .16], [tx, 1.09, tz + .16], .012); b.rod('steel', [tx + .01, .95, tz], [tx + .07, .97, tz], .006);
    const hx = (hob[0] + hob[1]) / 2, hw = (hob[1] - hob[0]) / 2, hz = -.01; b.box('screen', hob[0], .89, hz - .2, hob[1], .898, hz + .2, .003);
    for (const [i, k, r] of [[-.5, -.4, .05], [.5, -.4, .04], [-.5, .45, .035], [.5, .45, .05]]) { const px = hx + i * hw, pz = hz + k * .2; b.disc('steel', px, .898, .91, pz, r, .003); b.disc('black', px, .91, .918, pz, r * .75, .003); for (let q = 0; q < 4; q++) { const a = q * Math.PI / 2 + .785; b.rod('black', [px + Math.cos(a) * r * .6, .925, pz + Math.sin(a) * r * .6], [px + Math.cos(a) * r * 1.8, .925, pz + Math.sin(a) * r * 1.8], .005); b.rod('black', [px + Math.cos(a) * r * 1.75, .9, pz + Math.sin(a) * r * 1.75], [px + Math.cos(a) * r * 1.75, .926, pz + Math.sin(a) * r * 1.75], .005); } }
    for (let i = 0; i < 4; i++) { b.at.multiply(place(hx - .12 + i * .08, .898, hz + .165)); b.disc('steel', 0, 0, .018, 0, .014, .003); b.at.multiply(place(hx - .12 + i * .08, .898, hz + .165).invert()); }
    // wall cabinets with a gap for the hood
    const y0 = 1.5, y1 = 2.2, d = -z + .34, run = (a, c) => { const m = Math.max(1, Math.round((c - a) / .48)), w = (c - a) / m; b.box('cabinet', a, y0, -z, c, y1, d - .02, .003); for (let i = 0; i < m; i++) { b.box('cabinet', a + i * w + .0015, y0, d - .02, a + (i + 1) * w - .0015, y1, d, .003); const q = i % 2 ? a + i * w + .035 : a + (i + 1) * w - .035; b.box('black', q - .005, y0 + .05, d, q + .005, y0 + .2, d + .016, .003); } };
    run(-x + .005, hx - hw - .06); run(hx + hw + .06, x - .005);
    b.box('steel', hx - hw - .03, 1.5, -z, hx + hw + .03, 1.55, -z + .46, .004); b.box('steel', hx - .13, 1.55, -z, hx + .13, 2.896, -z + .24, .004, { grain: 'y' }); b.box('black', hx - hw + .02, 1.496, -z + .06, hx + hw - .02, 1.502, -z + .4, .002);
    b.turn('ceramic', -x + .25, .89, -z + .15, [[0, 0], [.05, 0], [.055, .01], [.055, .14], [.045, .15], [.045, .165], [0, .168]]); b.turn('ceramic', -x + .39, .89, -z + .14, [[0, 0], [.04, 0], [.045, .01], [.045, .1], [.036, .11], [.036, .122], [0, .125]]); b.box('walnut', .15, .89, -z + .03, .5, 1.13, -z + .05, .006, { grain: 'y' });
  },
  larder(b, W, D) { const x = W / 2, z = D / 2; b.box('black', -x, 0, -z, x, .1, z - .06, .002); b.box('cabinet', -x, .1, -z, x, .86, z - .04, .003); const n = Math.max(1, Math.round(W / .47)), w = W / n; for (let i = 0; i < n; i++) { b.box('cabinet', -x + i * w + .002, .105, z - .04, -x + (i + 1) * w - .002, .85, z - .02, .003); const q = i % 2 ? -x + i * w + .035 : -x + (i + 1) * w - .035; b.box('black', q - .005, .62, z - .02, q + .005, .8, z - .004, .003); } b.box('granite', -x, .86, -z, x, .89, z, .004);
    for (const y of [1.35, 1.7, 2.05]) { b.box('walnut', -x + .004, y, -z, x - .004, y + .025, -z + .26, .003); for (let i = 0; i < W / .22 - 1; i++) { const h = .1 + .05 * ((i * 7 + y * 20 | 0) % 3) / 2; b.turn('ceramic', -x + .13 + i * .22, y + .025, -z + .13, [[0, 0], [.04, 0], [.046, .006], [.046, h], [.038, h + .008], [.038, h + .02], [0, h + .022]], { n: 20 }); } } },
  washer(b, W, D) { const x = W / 2, z = D / 2; b.box('cabinet', -x, .02, -z, x, .85, z - .01, .012, { seg: 3 }); b.box('screen', -x + .2, .755, z - .012, x - .04, .82, z - .006, .002); b.at.multiply(place(0, .42, z - .012, Math.PI / 2)); b.turn('steel', 0, 0, 0, [[.15, 0], [.2, 0], [.205, .012], [.195, .03], [.165, .032], [.15, .015], [.15, 0]], { n: 44 }); b.turn('screen', 0, 0, 0, [[0, .03], [.06, .028], [.12, .02], [.155, .008]].reverse(), { n: 36 }); },
  bed(b, W, D) {
    const x = W / 2, z = D / 2; b.box('walnut', -x, .08, -z + .06, x, .3, z, .006); legs(b, 'black', x - .12, z - .14, .08, .025);
    b.box('linen', -x - .0, .12, -z, x, .95, -z + .08, .03, { seg: 4 }); for (let i = 1; i < 4; i++) b.box('linen', -x + i * W / 4 - .003, .5, -z + .078, -x + i * W / 4 + .003, .93, -z + .083, .002);
    b.box('cotton', -x + .025, .29, -z + .085, x - .025, .5, z - .02, .055, { seg: 5 });
    const top = (x0, y, z, k, a) => a * wave(x0, y, z, k); b.box('cotton', -x - .012, .27, -z + .62, x + .012, .545, z + .004, .06, { seg: 5, cell: .035, fold: (p, q, r) => top(p, q, r, 1, .009) + (q < .46 ? .008 * Math.sin((p + r) * 34) * Math.min(1, (.46 - q) / .1) : 0) });
    b.box('cotton', -x - .016, .3, -z + .55, x + .016, .562, -z + .78, .06, { seg: 5, cell: .035, fold: (p, q, r) => top(p, q, r, 3, .007) });
    b.box('linen', -x - .024, .29, z - .52, x + .024, .562, z - .14, .06, { seg: 5, cell: .035, fold: (p, q, r) => top(p, q, r, 5, .006) });
    for (const s of [-1, 1]) { b.cushion('cotton', .66, .42, .17, place(s * x * .5, .66, -z + .24, -.62)); b.cushion('olive', .42, .42, .15, place(s * .23 + .02, .67, -z + .43, -.55, s * -.12)); }
  },
  nightstand(b, W, D, f) { const x = W / 2, z = D / 2; b.box('walnut', -x, .14, -z, x, .5, z - .018, .004); b.box('walnut', -x + .003, .15, z - .018, x - .003, .32, z, .003); b.box('walnut', -x + .003, .324, z - .018, x - .003, .49, z, .003); for (const y of [.235, .41]) b.box('black', -.05, y - .005, z, .05, y + .005, z + .014, .003); legs(b, 'black', x - .03, z - .04, .14, .01); if (f.lamp) lamp(b, 0, .5, -.02); else { b.box('cotton', -.11, .5, -.08, .07, .52, .06, .004); b.turn('ceramic', .12, .5, .05, [[0, 0], [.03, 0], [.036, .08], [.033, .08], [.028, .008], [0, .006]], { n: 20 }); } },
  wardrobe(b, W, D) { const x = W / 2, z = D / 2, h = 2.4, n = Math.round(W / .6), w = W / n; b.box('black', -x, 0, -z, x, .08, z - .05, .002); b.box('walnut', -x, .08, -z, x, h, z - .022, .004, { grain: 'y' }); for (let i = 0; i < n; i++) { b.box('walnut', -x + i * w + .0015, .085, z - .02, -x + (i + 1) * w - .0015, h - .004, z, .003, { grain: 'y' }); const q = i % 2 ? -x + i * w + .04 : -x + (i + 1) * w - .04; b.box('black', q - .006, .9, z, q + .006, 1.4, z + .02, .003, { grain: 'y' }); } },
  wc(b, W, D) { const z = D / 2; b.box('ceramic', -.18, .38, -z, .18, .78, -z + .15, .025, { seg: 4 }); b.box('ceramic', -.185, .775, -z, .185, .8, -z + .155, .01, { seg: 3 }); b.disc('steel', 0, .8, .806, -z + .075, .024, .002); b.turn('ceramic', 0, 0, .06, [[0, .0], [.105, 0], [.11, .01], [.115, .14], [.15, .29], [.178, .36], [.18, .392], [.17, .4], [.135, .4], [.12, .37], [.09, .25], [0, .2]], { sz: 1.28, n: 40 }); b.box('ceramic', -.12, .02, -z, .12, .39, .02, .03, { seg: 4 }); b.turn('ceramic', 0, .4, .06, [[0, .02], [.17, .02], [.182, .012], [.182, .004], [.176, 0], [0, 0]].reverse(), { sz: 1.27, n: 40 }); },
  basin(b, W, D) { const x = W / 2, z = D / 2; b.box('walnut', -x + .01, .45, -z, x - .01, .78, z - .02, .004); b.box('walnut', -x + .013, .455, z - .02, x - .013, .775, z - .002, .003); b.box('black', -.06, .72, z - .002, .06, .73, z + .012, .003); b.box('granite', -x, .78, -z, x, .805, z, .003);
    b.turn('ceramic', 0, .805, .025, [[0, .0], [.1, 0], [.14, .03], [.165, .09], [.166, .115], [.158, .118], [.15, .1], [.12, .035], [.07, .016], [0, .014]], { n: 40, sz: .93, sx: 1.1 }); b.disc('steel', 0, .819, .822, .025, .02, .001); const q = -z + .045; b.rod('steel', [0, .8, q], [0, 1.02, q], .012); b.rod('steel', [0, 1.012, q], [0, 1.0, q + .13], .01); b.rod('steel', [0, 1.02, q], [0, 1.05, q + .05], .005);
    b.box('black', -x + .02, 1.15, -z, x - .02, 1.95, -z + .018, .004, { grain: 'y' }); b.box('mirror', -x + .03, 1.16, -z + .016, x - .03, 1.94, -z + .02, .001); },
  shower(b, W, D) { const z = -D / 2; b.disc('steel', 0, 0, .004, z + .12, .05, .001); b.box('steel', -.07, 1.0, z, .07, 1.06, z + .045, .01, { seg: 3 }); b.rod('steel', [0, 1.05, z + .035], [0, 2.1, z + .035], .009); b.rod('steel', [0, 2.095, z + .035], [0, 2.095, z + .25], .009); b.rod('steel', [0, 2.095, z + .25], [0, 2.05, z + .25], .009); b.disc('steel', 0, 2.035, 2.05, z + .25, .1, .004); for (const y of [1.3, 1.95]) b.rod('steel', [0, y, z], [0, y, z + .035], .008); b.rod('steel', [-.075, 1.03, z + .04], [-.13, 1.03, z + .05], .01); },
};

export function furnish(b, plan) {
  for (const f of plan.furniture) {
    const [x0, z0, x1, z1] = f.box, side = /x/.test(f.face), W = side ? z1 - z0 : x1 - x0, D = side ? x1 - x0 : z1 - z0;
    b.at.copy(place((x0 + x1) / 2, 0, (z0 + z1) / 2, 0, (TURN[f.face] + (f.turn ?? 0)) * Math.PI / 180)); make[f.type](b, W, D, f, (x0 + x1) / 2);
  }
  b.at.identity();
}

// Plants. Every leaf is one of three small shapes, placed thousands of times, so each kind draws in one call.
const mixer = s => () => (s = s * 16807 % 2147483647) / 2147483647;
function blade(rows, wide, bend, fold, dark, light) { // a leaf along +y, 1 long, 1 wide at its broadest, bending towards +z
  const P = [], C = [], I = [], a = new THREE.Color(dark), b = new THREE.Color(light), c = new THREE.Color();
  for (let i = 0; i <= rows; i++) { const t = i / rows, w = Math.max(wide(t), .03) / 2, z = bend * t * t; for (const s of [-1, 0, 1]) { P.push(s * w, t * (1 - .18 * bend * t), z + Math.abs(s) * w * fold); c.copy(a).lerp(b, t * .75 + (s ? 0 : .25)); C.push(c.r, c.g, c.b); } }
  for (let i = 0; i < rows; i++) for (const k of [0, 1]) { const q = i * 3 + k; I.push(q, q + 1, q + 4, q, q + 4, q + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
function bloom() { // six narrow petals round a pale yellow eye
  const P = [], C = [], I = []; for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2, s = P.length / 3, at = (r, w, y) => P.push(Math.cos(a) * r - Math.sin(a) * w, y, Math.sin(a) * r + Math.cos(a) * w); at(0, 0, 0); at(.6, -.2, .22); at(1, 0, .1); at(.6, .2, .22); C.push(.85, .78, .42, .96, .95, .9, .98, .97, .94, .96, .95, .9); I.push(s, s + 2, s + 1, s, s + 3, s + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}

export function plantUp(plan, mat) {
  const R = mixer(5021), { z: mid, inner, outer, beds } = plan.planting, V = (x, y, z) => new THREE.Vector3(x, y, z), X = V(1, 0, 0), Y = V(0, 1, 0), tint = new THREE.Color(), v = V(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion();
  const kinds = { strap: [blade(5, t => Math.pow(1 - t, .55) * Math.min(1, .55 + t * 2), .55, .5, '#3c5524', '#7d9445'), []], leaf: [blade(4, t => Math.sin(Math.PI * Math.pow(t, .72)) + .04, .3, .35, '#38542a', '#74904a'), []], bloom: [bloom(), []] };
  let bed = null; const m = new THREE.Matrix4();
  // Put down one leaf: foot, compass turn, lean from upright, length, width, own colour. Leaves that would touch glass or a wall are left out.
  const put = (kind, foot, turn, lean, len, wide, shade) => {
    q.setFromAxisAngle(Y, turn).multiply(q2.setFromAxisAngle(X, lean)); m.compose(foot, q, V(wide, len, kind === 'bloom' ? wide : len));
    for (const [y, z] of [[0, 0], [.5, .14], [.95, .5]]) { v.set(0, y, z).applyMatrix4(m); if (v.z > inner - wide * .4 || v.z < outer || v.x < bed[0] + .02 + wide * .4 || v.x > bed[2] - .02 - wide * .4 || (v.z > -.61 && v.y < 0)) return; }
    kinds[kind][1].push([m.clone(), tint.setHSL(.24 + (R() - .5) * .05, .1, .5 * shade * (.85 + R() * .3)).clone()]);
  };
  const T = Math.PI * 2, grow = {
    lily(x, z, h) { for (let i = 0; i < 15; i++) put('strap', V(x + (R() - .5) * .05, 0, z + (R() - .5) * .05), R() * T, .12 + R() * .55, h * (.75 + R() * .4), .026 + R() * .012, 1.75);
      if (R() < .62) { const t = R() * T, l = .1 * R(), s = h * (1.08 + R() * .22), top = V(x + Math.sin(t) * Math.sin(l) * s, Math.cos(l) * s, z + Math.cos(t) * Math.sin(l) * s); put('strap', V(x, 0, z), t, l * .6, s, .01, 1.9); for (let i = 0; i < 9; i++) { const a = R() * T, e = R() * 1.3; put('bloom', V(top.x + Math.sin(a) * Math.sin(e) * .055, top.y + Math.cos(e) * .045, top.z + Math.cos(a) * Math.sin(e) * .055), a, e, .03, .03, 2); } } },
    fern(x, z, h) { for (let i = 0; i < 34; i++) frond(x, z, R() * T, .25 + R() * .75, h * (.7 + R() * .45), .085, 15, 1.9); },
    palm(x, z, h) { for (let i = 0; i < 17; i++) frond(x + (R() - .5) * .1, z + (R() - .5) * .08, i * 2.4 + R(), .08 + i / 17 * .75, h * (.72 + R() * .35), .2, 18, 1.8); },
    broad(x, z, h) { for (let i = 0; i < 46; i++) { const t = R() * T, l = .1 + R() * .8, s = h * (.3 + R() * .55), foot = V(x + (R() - .5) * .08, 0, z), tip = V(foot.x + Math.sin(t) * Math.sin(l) * s, Math.cos(l) * s, foot.z + Math.cos(t) * Math.sin(l) * s); put('strap', foot, t, l, s, .012, 1.5); put('leaf', tip, t + (R() - .5), 1.05 + R() * .5, .17 + R() * .1, .11 + R() * .06, 1.75); } },
    shrub(x, z, h) { for (let i = 0; i < 420; i++) { const a = R() * T, u = R() * 1.9 - .9, r = Math.sqrt(1 - u * u) * (.75 + R() * .3); put('leaf', V(x + Math.sin(a) * r * h * .46, h * .5 + u * h * .45, z + Math.cos(a) * r * .24), a, Math.acos(Math.max(-1, Math.min(1, u))) * .8 + R() * .5, .055 + R() * .035, .03 + R() * .014, 1.3 + u * .5); if (i % 26 === 0) put('bloom', V(x + Math.sin(a) * r * h * .52, h * .53 + u * h * .48, z + Math.cos(a) * r * .27), a, .5 + R(), .022, .022, 2); } },
  };
  // One arching stem with leaflets down both sides
  function frond(x, z, turn, lean, len, reach, n, shade) {
    let p = V(x, 0, z), l = lean * .35; const step = len / n, side = V(Math.cos(turn), 0, -Math.sin(turn));
    for (let i = 0; i < n; i++) { const t = i / n, d = V(Math.sin(turn) * Math.sin(l), Math.cos(l), Math.cos(turn) * Math.sin(l)); if (p.z > inner || p.y < 0) return;
      put('strap', p, turn, l, step * 1.25, .008 * (1.3 - t), shade * .9);
      if (t > .22) { const size = reach * Math.pow(Math.sin(Math.PI * (.12 + .84 * (t - .22) / .78)), .7); for (const s of [-1, 1]) { const w = side.clone().multiplyScalar(s).addScaledVector(d, .75).normalize(); put('strap', p, Math.atan2(w.x, w.z), Math.acos(Math.max(-1, Math.min(1, w.y))), size * (.9 + R() * .2), Math.max(.011, size * .12), shade); } }
      p = p.clone().addScaledVector(d, step); l += lean * 1.5 / n; }
  }
  for (const b of beds) {
    bed = b.box; const [x0, , x1] = bed;
    if (b.fill) for (let x = x0 + .1; x < x1 - .08; x += .125) for (const z of [mid - .15, mid, mid + .13]) grow[b.fill[0]](x + (R() - .5) * .06, z + (R() - .5) * .05, b.fill[1] * (.85 + R() * .3));
    for (const [kind, x, h] of b.plants) grow[kind](x, mid, h);
    if (b.bare) continue;
    // Low green: over the soil, up against the kerb, and spilling over it here and there
    for (let i = 0; i < (x1 - x0) * 260; i++) { const x = x0 + R() * (x1 - x0), kerb = R() < .42, spill = Math.sin(x * 2.3) + Math.sin(x * 5.1 + 1) > .2, k = R(), z = kerb ? -.6 - k * .13 : -.6 + R() * .45, y = kerb ? (spill ? .47 - k * k * .06 : .2 + R() * .22) : .02 + R() * b.cover; if (kerb && !spill && z < -.6) continue; put('leaf', V(x, y, z), kerb ? Math.PI + (R() - .5) * 2.4 : R() * T, .5 + R() * .9, .06 + R() * .05, .045 + R() * .03, 1.5); }
  }
  const out = new THREE.Group();
  for (const [name, [geo, list]] of Object.entries(kinds)) { const mesh = new THREE.InstancedMesh(geo, mat, list.length); list.forEach(([a, c], i) => { mesh.setMatrixAt(i, a); mesh.setColorAt(i, name === 'bloom' ? c.setScalar(1) : c); }); mesh.name = 'plants ' + name; mesh.castShadow = name !== 'bloom'; mesh.receiveShadow = true; mesh.frustumCulled = false; out.add(mesh); }
  return out;
}
