// Walking: where the body can stand, how doors move, how to get from A to B. No drawing here, so it can be tested alone.
import { doorRig, treads, LEAF } from './build.js';
import { lobbyBlocks, lobbyTreads } from './lobby.js';
import { openings, shape, gap } from './fronts.js';

export const BODY = { radius: 0.2, eye: 1.6, speed: 1.5, run: 2.6, step: 0.2 };
const EPS = 1e-6, SWING = 0.55, EASE = 0.75; // seconds for a room door, and for a cupboard or drawer

const minus = (r, c) => { // rectangle r with c cut out
  const x0 = Math.max(r[0], c[0]), z0 = Math.max(r[1], c[1]), x1 = Math.min(r[2], c[2]), z1 = Math.min(r[3], c[3]);
  if (x1 - x0 < EPS || z1 - z0 < EPS) return [r];
  return [[r[0], r[1], r[2], z0], [r[0], z1, r[2], r[3]], [r[0], z0, x0, z1], [x1, z0, r[2], z1]].filter(q => q[2] - q[0] > EPS && q[3] - q[1] > EPS);
};

export class Walker {
  constructor(plan) {
    this.plan = plan; const near = plan.lobby; this.places = near ? [...plan.rooms, ...near.rooms] : plan.rooms;
    this.slab = near ? [...plan.slab, ...near.floors.map(f => f.area), [near.stair.up[0], near.stair.foot, near.stair.up[1], near.stair.landing[1]], near.stair.landing] : plan.slab;
    // Everything that stands on the floor stops the body: walls of any height, railing, open edges.
    let walls = plan.walls.map(w => w.box); for (const d of plan.doors) walls = walls.flatMap(w => minus(w, d.box));
    this.furniture = plan.furniture.filter(f => !f.flat);
    this.shell = walls; this.tall = plan.walls.filter(w => !w.h).map(w => w.box); for (const d of plan.doors) this.tall = this.tall.flatMap(w => minus(w, d.box));
    this.walls = [...walls, plan.railing.box, ...plan.limits, ...(near ? lobbyBlocks(near) : []), ...this.furniture.filter(f => !f.turn).map(f => f.box)];
    this.angled = this.furniture.filter(f => f.turn).map(f => { const q = f.turn * Math.PI / 180, a = [Math.cos(q), -Math.sin(q)], b = [Math.sin(q), Math.cos(q)], w = f.box[2] - f.box[0], h = f.box[3] - f.box[1], c = [(f.box[0] + f.box[2]) / 2, (f.box[1] + f.box[3]) / 2]; return { o: [c[0] - a[0] * w / 2 - b[0] * h / 2, c[1] - a[1] * w / 2 - b[1] * h / 2], a, b, w, h }; });
    this.doors = plan.doors.map(d => ({ id: d.id, name: d.name, rig: doorRig(d), t: 0, want: 0, held: false })); for (const d of this.doors) d.parts = t => d.rig.sliding ? [] : this.parts(d, t);
    this.fronts = openings(plan, this.doors); for (const r of this.fronts) r.p = 0; // p: how far along in time, t: how far out, both 0 to 1
    this.treads = [...treads(plan), ...(near ? lobbyTreads(near) : [])]; this.x = 0; this.z = 0; this.y = 0; this.path = []; this.stuck = 0;
    this.makeGrid();
  }

  // Door parts as solid shapes: { o: corner, a, b: unit axes, w, h: lengths }
  parts(d, t = d.t) {
    const r = d.rig, { T, G } = LEAF;
    if (r.sliding) { const x = r.x(t), f = r.fixed; return [{ o: [f[0], f[1]], a: [1, 0], b: [0, 1], w: f[2] - f[0], h: T }, { o: [x, r.z[0]], a: [1, 0], b: [0, 1], w: r.width, h: T }]; }
    const { a, b } = r.axes(t); return [{ o: [r.hinge[0] + a[0] * G + b[0] * G, r.hinge[1] + a[1] * G + b[1] * G], a, b, w: r.L - G, h: T }];
  }

  ground(x, z, from = this.y) { let y = 0; for (const s of this.treads) if (x >= s.box[0] && x <= s.box[2] && z >= s.box[1] && z <= s.box[3] && s.y - from <= 2) y = Math.max(y, s.y); return y; }

  // Push the point out of every solid shape. Returns [x, z, deepest overlap left].
  settle(x, z, r = BODY.radius, doors = this.doors) {
    const shapes = [...this.angled, ...doors.flatMap(d => this.parts(d)), ...this.fronts.filter(f => f.t > 0.02).map(f => shape(f, f.t))]; let left = 0;
    for (let i = 0; i < 12; i++) {
      left = 0;
      const push = (dx, dz, d) => { left = Math.max(left, r - d); x += dx / d * (r - d + EPS); z += dz / d * (r - d + EPS); };
      for (const b of this.walls) {
        const px = Math.min(b[2], Math.max(b[0], x)), pz = Math.min(b[3], Math.max(b[1], z)), dx = x - px, dz = z - pz, d = Math.hypot(dx, dz);
        if (d < EPS) return [x, z, r]; if (d < r) push(dx, dz, d);
      }
      for (const s of shapes) {
        const ux = x - s.o[0], uz = z - s.o[1], u = ux * s.a[0] + uz * s.a[1], v = ux * s.b[0] + uz * s.b[1];
        const du = u - Math.min(s.w, Math.max(0, u)), dv = v - Math.min(s.h, Math.max(0, v)), d = Math.hypot(du, dv);
        if (d < EPS) return [x, z, r]; if (d < r) push(du * s.a[0] + dv * s.b[0], du * s.a[1] + dv * s.b[1], d);
      }
      if (left < 1e-5) break;
    }
    return [x, z, left];
  }

  // Move by (dx, dz) in 4 cm slices. Slides along walls; never ends a slice inside anything.
  move(dx, dz) {
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.04));
    for (let i = 0; i < n; i++) {
      const [x, z, left] = this.settle(this.x + dx / n, this.z + dz / n);
      if (left > 1e-4 || Math.hypot(x - this.x, z - this.z) > 0.1) break;
      const y = this.ground(x, z); if (Math.abs(y - this.y) > BODY.step + EPS) break;
      this.x = x; this.z = z; this.y = y;
    }
  }

  // Standing in front of a door: within the width of the opening, close to either face.
  near(d) {
    const b = d.rig.pass, alongX = b[2] - b[0] > b[3] - b[1], [p, q, lo, hi, f0, f1] = alongX ? [this.x, this.z, b[0], b[2], b[1], b[3]] : [this.z, this.x, b[1], b[3], b[0], b[2]];
    if (p < lo - 0.15 || p > hi + 0.15) return false;
    const s = d.rig.sliding ? 0 : d.rig.dir[alongX ? 1 : 0], reach = side => side === s ? 1.7 : 1.15;
    return q < f0 ? f0 - q < reach(-1) : q > f1 ? q - f1 < reach(1) : true;
  }
  inArc(d) {
    if (d.rig.sliding) return false; const [hx, hz] = d.rig.hinge, gx = this.x - hx, gz = this.z - hz, r = BODY.radius;
    const v = gx * d.rig.dir[0] + gz * d.rig.dir[1], u = gx * d.rig.n[0] + gz * d.rig.n[1];
    return Math.hypot(gx, gz) < d.rig.L + r + 0.02 && v > 0 && u > -0.1 && Math.atan2(v, u) > d.t * Math.PI / 2; // ahead of the leaf, not behind it
  }
  clearSpot(fine) { // the nearest place that is fine, with nothing in between
    const g = this.grid; let best = null, bd = 1.6;
    const open = (x, z) => this.walls.every(b => Math.hypot(x - Math.min(b[2], Math.max(b[0], x)), z - Math.min(b[3], Math.max(b[1], z))) > BODY.radius - 0.012);
    for (let c = 0; c < g.free.length; c++) { if (!g.free[c]) continue; const [x, z] = g.mid(c), q = Math.hypot(x - this.x, z - this.z);
      if (q >= bd || !fine(x, z)) continue;
      let ok = true; for (let t = 0.05; t < q && ok; t += 0.05) ok = open(this.x + (x - this.x) * t / q, this.z + (z - this.z) * t / q); if (ok) { bd = q; best = { x, z, time: 0 }; } }
    return best;
  }
  toggle(id) { const d = this.doors.find(q => q.id === id); d.want = d.want ? 0 : 1; d.held = !d.want; }

  // Drawers, cupboards, wardrobes and the fridge. What cannot stand open together with it closes first.
  toggleFront(id) {
    const r = this.fronts.find(q => q.id === id); if (!r || r.fixed) return null; r.want = r.want ? 0 : 1; r.push = 0;
    if (r.want) for (const o of r.clash) { const f = this.fronts.find(q => q.id === o); if (f) f.want = 0; else { const d = this.doors.find(q => q.id === o); d.want = 0; d.held = true; } }
    return r;
  }
  shutFronts() { for (const r of this.fronts) r.want = 0; }
  inReach(r, x = this.x, z = this.z, room = BODY.radius + 0.01) { for (let t = r.t; ; t = Math.min(1, t + 0.08)) { if (gap(shape(r, t), x, z)[0] < room) return true; if (t >= 1) return false; } }
  moveFronts(dt) {
    let busy = false;
    for (const r of this.fronts) {
      if (r.p === r.want) continue; busy = true;
      if (r.want) {
        if (r.clash.some(o => (this.fronts.find(q => q.id === o) ?? this.doors.find(q => q.id === o)).t > 0)) continue;
        if (this.inReach(r) && (this.aside || (this.aside = this.clearSpot((x, z) => !this.inReach(r, x, z, BODY.radius + 0.04))))) continue; // you stand where it wants to go: a step back first
      }
      let todo = dt / EASE; while (todo > 0 && r.p !== r.want) {
        const was = [r.p, r.t], s = Math.min(todo, 0.02); todo -= s; r.p = r.want ? Math.min(1, r.p + s) : Math.max(0, r.p - s); r.t = r.p * r.p * (3 - 2 * r.p);
        const [x, z, left] = this.settle(this.x, this.z); if (left > 1e-4 || Math.hypot(x - this.x, z - this.z) > 0.1 || Math.abs(this.ground(x, z) - this.y) > BODY.step) { [r.p, r.t] = was; break; }
        this.x = x; this.z = z;
      }
    }
    return busy;
  }
  // Walking on against an open front pushes it shut, unless you stand on its inner side.
  lean(dt, wish, got) {
    for (const r of this.fronts) { if (!r.want || r.t < 0.05) continue; const s = shape(r, r.t), [d] = gap(s, this.x, this.z); if (d > BODY.radius + 0.03 || got > wish * 0.5) { r.push = 0; continue; }
      if (r.hinge) { const c = [this.x - s.o[0], this.z - s.o[1]]; if (c[0] * s.b[0] + c[1] * s.b[1] > s.h && c[0] * s.a[0] + c[1] * s.a[1] < s.w) continue; }
      r.push = (r.push ?? 0) + dt; if (r.push > 0.18) r.want = 0; }
  }

  // One frame. dir is the wish in plan directions, length 0 to 1.
  tick(dt, dir = [0, 0], run = false) {
    dt = Math.min(dt, 0.1); let busy = false;
    for (const d of this.doors) {
      const near = this.near(d); if (!near) d.held = false;
      if (near && !d.held) d.want = 1;
      if (d.t === d.want) continue;
      if (d.want && d.fronts) { const out = this.fronts.filter(r => d.fronts.includes(r.id) && r.t > 0); for (const r of out) r.want = 0; if (out.length) { busy = true; continue; } }
      if (d.want && this.inArc(d) && (this.aside || (this.aside = this.clearSpot((x, z) => { const [hx, hz] = d.rig.hinge, { dir } = d.rig; return (x - hx) * dir[0] + (z - hz) * dir[1] >= 0.15 && Math.hypot(x - hx, z - hz) >= d.rig.L + BODY.radius + 0.03; })))) { busy = true; d.t = Math.max(0, d.t - dt / SWING); continue; }
      busy = true;
      let todo = dt / SWING; // small turns, so a leaf can only ever nudge you, never sweep through you
      while (todo > 0 && d.t !== d.want) {
        const was = d.t, s = Math.min(todo, 0.02); todo -= s;
        d.t = d.want > was ? Math.min(1, was + s) : Math.max(0, was - s);
        const [x, z, left] = this.settle(this.x, this.z);
        if (left > 1e-4 || Math.hypot(x - this.x, z - this.z) > 0.1 || Math.abs(this.ground(x, z) - this.y) > BODY.step) { d.t = was; break; }
        this.x = x; this.z = z;
      }
    }
    busy = this.moveFronts(dt) || busy;
    // Standing in the arc of a door that wants to open: step to the nearest clear spot, then it opens.
    if (this.aside) {
      const s = this.aside, gx = s.x - this.x, gz = s.z - this.z, g = Math.hypot(gx, gz), v = Math.min(g, 1.8 * dt), px = this.x, pz = this.z; s.time += dt;
      if (g > 0.01) this.move(gx / g * v, gz / g * v);
      if (g <= 0.02 || s.time > 1.5 || Math.hypot(this.x - px, this.z - pz) < v * 0.1) this.aside = null; return true;
    }
    const len = Math.hypot(...dir);
    if (len > 0.01) { this.path = []; const v = (run ? BODY.run : BODY.speed) * dt / Math.max(1, len), px = this.x, pz = this.z; this.move(dir[0] * v, dir[1] * v); this.lean(dt, v * len, Math.hypot(this.x - px, this.z - pz)); return true; }
    if (this.path.length) {
      let budget = BODY.speed * dt; const sx = this.x, sz = this.z, all = budget;
      while (budget > 1e-4 && this.path.length) {
        const [tx, tz] = this.path[0], gx = tx - this.x, gz = tz - this.z, g = Math.hypot(gx, gz), go = Math.min(g, budget);
        if (g < 0.02) { this.path.shift(); continue; }
        const px = this.x, pz = this.z; this.move(gx / g * go, gz / g * go); budget -= go;
        if (Math.hypot(this.x - px, this.z - pz) < go * 0.2) break;
      }
      this.lean(dt, all, Math.hypot(this.x - sx, this.z - sz));
      this.stuck = Math.hypot(this.x - sx, this.z - sz) < BODY.speed * dt * 0.1 ? this.stuck + dt : 0;
      if (this.stuck > 0.6) { const end = this.goal; this.stuck = 0; this.tries++; if (this.tries > 4 || !this.walkTo(...end, true)) this.path = []; }
      return true;
    }
    return busy;
  }

  // 5 cm map of places the body fits with every door open.
  makeGrid() {
    const s = 0.05, B = this.slab.reduce((a, b) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])]);
    const nx = Math.ceil((B[2] - B[0]) / s), nz = Math.ceil((B[3] - B[1]) / s), free = new Uint8Array(nx * nz), open = [...this.angled, ...this.doors.flatMap(d => this.parts(d, 1))];
    this.fits = (x, z, r) => {
      for (const b of this.walls) if (Math.hypot(x - Math.min(b[2], Math.max(b[0], x)), z - Math.min(b[3], Math.max(b[1], z))) < r) return false;
      for (const q of open) { const ux = x - q.o[0], uz = z - q.o[1], u = ux * q.a[0] + uz * q.a[1], v = ux * q.b[0] + uz * q.b[1]; if (Math.hypot(u - Math.min(q.w, Math.max(0, u)), v - Math.min(q.h, Math.max(0, v))) < r) return false; }
      return true;
    };
    const wide = BODY.radius + 0.02, onSlab = (x, z) => this.slab.some(b => x >= b[0] && x < b[2] && z > b[1] && z < b[3]);
    for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) { const x = B[0] + (i + .5) * s, z = B[1] + (k + .5) * s; if (onSlab(x, z) && this.fits(x, z, wide)) free[i * nz + k] = this.fits(x, z, 0.38) ? 1 : 2; }
    this.grid = { s, B, nx, nz, free, at: (x, z) => { const i = Math.floor((x - B[0]) / s), k = Math.floor((z - B[1]) / s); return i < 0 || k < 0 || i >= nx || k >= nz ? -1 : i * nz + k; }, mid: c => [B[0] + (Math.floor(c / nz) + .5) * s, B[1] + (c % nz + .5) * s] };
    // Only places connected to the foyer count: planters and shafts are never a target.
    const f = this.plan.rooms[0].box, seen = new Uint8Array(free.length), q = [this.grid.at((f[0] + f[2]) / 2, (f[1] + f[3]) / 2)]; seen[q[0]] = 1;
    while (q.length) { const c = q.pop(); for (const n of [c + nz, c - nz, c + 1, c - 1]) if (free[n] && !seen[n]) { seen[n] = 1; q.push(n); } }
    for (let c = 0; c < free.length; c++) if (!seen[c]) free[c] = 0;
  }
  nearest(x, z, reach) { const g = this.grid; let best = -1, bd = reach; for (let c = 0; c < g.free.length; c++) if (g.free[c]) { const [a, b] = g.mid(c), d = Math.hypot(a - x, b - z); if (d < bd) { bd = d; best = c; } } return best; }

  walkTo(x, z, again = false) {
    const g = this.grid, { nz, free } = g, start = this.nearest(this.x, this.z, 1), end = this.nearest(x, z, 1.4); if (start < 0 || end < 0) return false;
    const [ex, ez] = g.mid(end), cost = new Float64Array(free.length).fill(Infinity), prev = new Int32Array(free.length).fill(-1), heap = [[0, start]];
    const add = e => { let i = heap.push(e) - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
    const take = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { let m = i; for (const c of [2 * i + 1, 2 * i + 2]) if (c < heap.length && heap[c][0] < heap[m][0]) m = c; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
    cost[start] = 0; const level = c => this.treads.length ? this.ground(...g.mid(c)) : 0;
    while (heap.length) {
      const [, c] = take(); if (c === end) break;
      for (const [d, l] of [[nz, 1], [-nz, 1], [1, 1], [-1, 1], [nz + 1, 1.414], [nz - 1, 1.414], [1 - nz, 1.414], [-nz - 1, 1.414]]) {
        const n = c + d; if (!free[n] || (l > 1 && (!free[c + (Math.abs(d) > 1 ? Math.sign(d) * nz : 0)] || !free[n - Math.sign(d) * nz]))) continue;
        if (this.treads.length && Math.abs(level(n) - level(c)) > BODY.step) continue;
        const k = cost[c] + l * (free[n] === 2 ? 1.8 : 1); if (k < cost[n]) { cost[n] = k; prev[n] = c; const [a, b] = g.mid(n); add([k + Math.hypot(a - ex, b - ez) / g.s, n]); }
      }
    }
    if (end !== start && prev[end] < 0) return false;
    const raw = []; for (let c = end; c >= 0; c = prev[c]) raw.unshift(g.mid(c));
    const straight = (p, q) => { const n = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 0.03); let y = this.ground(...p); for (let i = 1; i <= n; i++) { const a = p[0] + (q[0] - p[0]) * i / n, b = p[1] + (q[1] - p[1]) * i / n, h = this.ground(a, b); if (!this.fits(a, b, BODY.radius + 0.015) || Math.abs(h - y) > BODY.step) return false; y = h; } return true; };
    const out = []; let i = 0; while (i < raw.length - 1) { let j = raw.length - 1; while (j > i + 1 && !straight(raw[i], raw[j])) j = j - i > 12 ? j - 6 : j - 1; out.push(raw[j]); i = j; }
    this.path = out.length ? out : [raw[0]]; this.goal = [ex, ez]; this.stuck = 0; if (!again) this.tries = 0;
    for (const d of this.doors) d.held = false;
    // Whatever stands open across the way closes while you come
    const way = [[this.x, this.z], ...this.path]; for (const r of this.fronts) { if (!r.want && !r.t) continue; const s = shape(r, 1); let hit = false; for (let i = 1; i < way.length && !hit; i++) { const [a, b] = [way[i - 1], way[i]], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.05); for (let k = 0; k <= n && !hit; k++) hit = gap(s, a[0] + (b[0] - a[0]) * k / Math.max(1, n), a[1] + (b[1] - a[1]) * k / Math.max(1, n))[0] < BODY.radius + 0.04; } if (hit) r.want = 0; }
    return true;
  }

  roomAt(x = this.x, z = this.z) { return this.places.find(r => x >= r.box[0] && x <= r.box[2] && z >= r.box[1] && z <= r.box[3]) || null; }

  // A good place to stand in a room: a free corner, clear of door swings, looking across to the window side.
  spot(id) {
    const r = this.places.find(q => q.id === id), [x0, z0, x1, z1] = r.box, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    if (r.stand) return { x: r.stand[0], z: r.stand[1], look: [r.stand[2], r.stand[3]] };
    if (id === 'foyer') { const d = this.plan.doors[0].box, dx = (d[0] + d[2]) / 2; return { x: dx > cx ? x0 + 0.7 : x1 - 0.7, z: cz, look: [dx, cz] }; } // back to the open end, facing the front door
    const lights = [...this.plan.windows.filter(w => !w.fan), ...this.plan.doors.filter(d => d.sliding)].map(w => [(w.box[0] + w.box[2]) / 2, (w.box[1] + w.box[3]) / 2]).filter(([a, b]) => a > x0 - .3 && a < x1 + .3 && b > z0 - .3 && b < z1 + .3);
    const clear = (x, z) => this.fits(x, z, 0.25) && this.doors.every(d => [0, .15, .3, .45, .6, .75, .9, 1].every(t => this.parts(d, t).every(q => { const ux = x - q.o[0], uz = z - q.o[1], u = ux * q.a[0] + uz * q.a[1], v = ux * q.b[0] + uz * q.b[1]; return Math.hypot(u - Math.min(q.w, Math.max(0, u)), v - Math.min(q.h, Math.max(0, v))) > 0.24; })));
    let best = null;
    for (let i = 0; i <= 16; i++) for (let k = 0; k <= 16; k++) {
      const x = x0 + 0.3 + (x1 - x0 - 0.6) * i / 16, z = z0 + 0.3 + (z1 - z0 - 0.6) * k / 16; if (this.roomAt(x, z) !== r || !clear(x, z) || this.grid.free[this.grid.at(x, z)] === 0) continue;
      const far = Math.hypot(x - cx, z - cz) + (lights.length ? 1.5 * Math.min(...lights.map(l => Math.hypot(l[0] - x, l[1] - z))) : 0); if (!best || far > best.far) best = { x, z, far };
    }
    if (!best) return { x: cx, z: cz, look: [cx, z0] };
    const t = lights[0]; return { x: best.x, z: best.z, look: t ? [(t[0] + cx) / 2, (t[1] + cz) / 2] : [cx, cz] };
  }
  jump(id) { const s = this.spot(id); this.path = []; this.aside = null; this.x = s.x; this.z = s.z; this.y = this.ground(s.x, s.z); for (const r of this.fronts) if (r.t && gap(shape(r, r.t), s.x, s.z)[0] < BODY.radius + 0.05) r.p = r.t = r.want = 0; [this.x, this.z] = this.settle(s.x, s.z); return Math.atan2(-(s.look[0] - this.x), -(s.look[1] - this.z)); }
}
