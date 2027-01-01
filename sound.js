// Every sound in the home, made from noise and plain tones as you walk. There are no recordings.
// place() says where you stand, step(), front() and door() say what happens. plan() keeps the breeze, the birds and the music going.
const D = [0, 2, 4, 7, 9], NOTE = n => 293.66 * 2 ** (Math.floor(n / 5) + D[((n % 5) + 5) % 5] / 12); // five notes of D major, n steps up from D4
const CHORDS = [[-24, -12, -5, 2], [-27, -15, -8, -3], [-29, -17, -8, 0], [-27 + 2, -17 + 2, -10 + 2, 2]], HZ = s => 293.66 * 2 ** (s / 12); // D, B minor, G, A: half tones from D4
const near = (v, k) => v * (1 + (Math.random() - .5) * 2 * k);

export class Sound {
  constructor() { this.ctx = null; this.on = true; this.foot = 1; this.where = { open: .1, pan: 0, hall: 0, tile: 0, fridge: 0 }; try { this.on = localStorage.getItem('flat-sound') !== 'off'; } catch {} }

  // Browsers allow sound only after a click, so this is called from one.
  wake() {
    if (!this.ctx && this.on) { const C = window.AudioContext ?? window.webkitAudioContext; if (!C) return; this.build(new C()); this.clock = setInterval(() => this.ctx.state === 'running' && this.plan(this.ctx.currentTime + 1.5), 300); document.addEventListener('visibilitychange', () => this.rest()); }
    this.rest();
  }
  rest() { if (!this.ctx) return; const go = this.on && !document.hidden, t = this.ctx.currentTime; clearTimeout(this.nap); if (go) { this.ctx.resume(); this.out.gain.setTargetAtTime(1, t, .12); } else { this.out.gain.setTargetAtTime(0, t, .05); this.nap = setTimeout(() => this.ctx.suspend(), 300); } }
  set(on) { this.on = on; try { localStorage.setItem('flat-sound', on ? 'on' : 'off'); } catch {} this.wake(); }

  build(ctx) {
    this.ctx = ctx; const t = ctx.currentTime, gain = (v, to) => { const g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; }, filter = (type, f, q, to) => { const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; n.connect(to); return n; };
    const cap = ctx.createDynamicsCompressor(); Object.entries({ threshold: -16, knee: 12, ratio: 8, attack: .003, release: .2 }).forEach(([k, v]) => { cap[k].value = v; }); cap.connect(ctx.destination); this.out = gain(1, cap);
    // Noise: white, pink (softer on top) and brown (a rumble). The ends are blended, so a loop has no click.
    const make = (sec, next) => { const r = ctx.sampleRate, n = sec * r | 0, f = .25 * r | 0, b = ctx.createBuffer(1, n, r), d = b.getChannelData(0), a = new Float32Array(n + f); for (let i = 0; i < n + f; i++) a[i] = next(); let sum = 0; for (let i = 0; i < n; i++) { const k = i < f ? i / f : 1; d[i] = a[i] * Math.sqrt(k) + (i < f ? a[n + i] * Math.sqrt(1 - k) : 0); sum += d[i] * d[i]; } const s = .25 / Math.sqrt(sum / n); for (let i = 0; i < n; i++) d[i] *= s; return b; };
    const w = () => Math.random() * 2 - 1, p = [0, 0, 0], q = { v: 0 }; this.noise = { white: make(2, w), pink: make(7, () => { const x = w(); p[0] = .997 * p[0] + x * .029; p[1] = .985 * p[1] + x * .032; p[2] = .95 * p[2] + x * .048; return p[0] + p[1] + p[2] + x * .05; }), brown: make(7, () => (q.v = q.v * .996 + w() * .05)) };
    // Two echoes: a furnished room, and the stone lobby and stair
    const echo = (sec, fall, dark) => { const r = ctx.sampleRate, n = sec * r | 0, b = ctx.createBuffer(2, n, r); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let l = 0; for (let i = 0; i < n; i++) { const s = i / r, k = Math.exp(-s * 20) * (1 - dark) + dark * .35; l += (w() - l) * Math.max(.08, k); d[i] = l * Math.exp(-s * fall) * Math.min(1, s * 250); } } const v = ctx.createConvolver(); v.buffer = b; v.connect(this.out); return v; };
    this.fx = gain(1, this.out); this.toRoom = gain(.2, echo(.5, 13, .5)); this.toHall = gain(0, echo(2.4, 2.6, .55)); this.fx.connect(this.toRoom); this.fx.connect(this.toHall);
    // The air outside, heard through whatever stands between you and it
    const loop = (b, to, rate = 1) => { const s = ctx.createBufferSource(); s.buffer = this.noise[b]; s.loop = true; s.playbackRate.value = rate; s.connect(to); s.start(t, Math.random() * 1.5); return s; };
    this.airPan = ctx.createStereoPanner(); this.airPan.connect(this.out); this.airVol = gain(0, this.airPan); this.airDull = filter('lowpass', 500, .3, this.airVol);
    this.wind = gain(.3, this.airDull); loop('pink', filter('bandpass', 430, .5, this.wind)); this.leaves = gain(.02, this.airDull); loop('white', filter('highpass', 2600, .4, filter('lowpass', 7200, .4, this.leaves)), .9); this.town = gain(.2, this.airDull); loop('brown', filter('lowpass', 260, .4, filter('highpass', 75, .5, this.town)), .8);
    this.hum = gain(0, this.out); for (const [f, v] of [[100, .5], [150, .22], [200, .3], [301, .08]]) { const o = ctx.createOscillator(); o.frequency.value = f; o.connect(gain(v, this.hum)); o.start(t); }
    // Music: a soft pad and a few plucked notes, with an echo of their own
    this.music = gain(0, this.out); this.music.gain.setTargetAtTime(.17, t + 1.5, 3); const send = gain(.5, echo(3.2, 1.7, .4)), late = ctx.createDelay(1.5), back = gain(.32, late); late.delayTime.value = .75; late.connect(back); late.connect(gain(.35, this.music)); this.music.connect(send); this.pluckTo = gain(1, this.music); this.pluckTo.connect(late); this.pad = filter('lowpass', 760, .2, this.music);
    this.bar = 0; this.nextBar = t + 2; this.nextGust = t; this.nextBird = t + 4; this.place(this.where, 0);
  }

  /* Small building blocks */
  // A short puff of noise. f: pitch of the filter (start, end), a and d: seconds to rise and to fall
  puff(to, t, { type = 'bandpass', f = [1000], q = .8, v = .1, a = .002, d = .05, b = 'white', hold = 0 }) {
    const c = this.ctx, s = c.createBufferSource(), n = c.createBiquadFilter(), g = c.createGain(), end = t + a + hold + d * 5; s.buffer = this.noise[b]; n.type = type; n.Q.value = q; n.frequency.setValueAtTime(f[0], t); if (f[1]) n.frequency.exponentialRampToValueAtTime(f[1], t + a + hold + d);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); if (hold) g.gain.setValueAtTime(v, t + a + hold); g.gain.setTargetAtTime(0, t + a + hold, d); s.connect(n).connect(g).connect(to); s.start(t, Math.random() * 1.2, end - t); s.stop(end); return g;
  }
  // A struck body: a few tones that die away. list: [pitch, strength, seconds]
  ring(to, t, list, v = 1, drop = 1) { const c = this.ctx; for (const [f, k, d] of list) { const o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(f, t); if (drop !== 1) o.frequency.exponentialRampToValueAtTime(f * drop, t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(k * v, t + .0015); g.gain.setTargetAtTime(0, t + .0015, d / 3); o.connect(g).connect(to); o.start(t); o.stop(t + d * 2); } }
  at({ pan = 0, far = 1 } = {}) { const c = this.ctx, p = c.createStereoPanner(), g = c.createGain(); p.pan.value = Math.max(-.85, Math.min(.85, pan)); g.gain.value = 1 / (1 + Math.max(0, far - .8) * .45); g.connect(p).connect(this.fx); return g; }
  get awake() { return this.on && this.ctx?.state !== 'suspended' && !!this.ctx; }

  /* Footsteps: stone, tile, wood, rug, stairs */
  step(on, fast = false, t = this.ctx?.currentTime) {
    if (!this.awake) return; this.foot = -this.foot; const to = this.at({ pan: this.foot * .1 }), v = near(fast ? .42 : .32, .14), k = near(1, .05), toe = t + near(fast ? .05 : .075, .15);
    if (on === 'wood') { this.ring(to, t, [[118 * k, .13, .16], [197 * k, .14, .13], [342 * k, .1, .09], [610 * k, .05, .05]], v, .93); this.puff(to, t, { type: 'lowpass', f: [1200, 480], v: .2 * v, d: .028 }); this.ring(to, toe, [[231 * k, .06, .1], [402 * k, .035, .07]], v); this.puff(to, toe, { type: 'lowpass', f: [900], v: .05 * v, d: .03 }); if (Math.random() < .09) this.creak(to, toe + .02, .014); return; }
    if (on === 'rug') { this.puff(to, t, { type: 'lowpass', f: [420, 190], v: .42 * v, a: .008, d: .045, b: 'pink' }); this.puff(to, toe, { type: 'lowpass', f: [520, 260], v: .18 * v, a: .01, d: .05, b: 'pink' }); return; }
    const stair = on === 'stairs'; if (stair) to.gain.value *= .7; const tile = on === 'tile', up = stair ? .86 : tile ? 1.16 : 1; // stairs: a heavier heel on a hollow step, and a scrape of the sole
    this.ring(to, t, [[96 * up * k, stair ? .2 : .07, stair ? .13 : .07], [940 * up * k, .08, .03], [1730 * up * k, .06, .022], [2870 * up * k, .035, .016]], v, .85); this.puff(to, t, { f: [2500 * up * k, 1500 * up], q: .7, v: .5 * v, a: .0012, d: .011 });
    this.puff(to, toe, { f: [1750 * up * k], q: .6, v: (stair ? .24 : .2) * v, a: .004, d: .018 }); if (stair) { this.puff(to, t + .018, { f: [3600, 2200], q: .9, v: .12 * v, a: .02, d: .035 }); this.ring(to, t, [[168 * k, .16, .16], [251 * k, .09, .11]], v, .95); } else if (Math.random() < .3) this.puff(to, toe + .02, { f: [3100], q: .8, v: .05 * v, a: .02, d: .03 });
  }
  creak(to, t, v) { const c = this.ctx, o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain(), d = near(.26, .3); o.type = 'sawtooth'; o.frequency.setValueAtTime(near(92, .2), t); o.frequency.linearRampToValueAtTime(near(138, .2), t + d * .6); o.frequency.linearRampToValueAtTime(near(104, .2), t + d); f.type = 'bandpass'; f.frequency.value = near(820, .25); f.Q.value = 5; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + d * .3); g.gain.linearRampToValueAtTime(0, t + d); o.connect(f).connect(g).connect(to); o.start(t); o.stop(t + d + .02); }
  clink(to, t, n, v, [a, b] = [2300, 4300]) { for (let i = 0; i < n; i++) { const f = a + Math.random() * (b - a); this.ring(to, t + Math.random() * .22, [[f, .5, .22], [f * 2.76, .2, .1], [f * 1.51, .16, .14]], v * near(1, .5)); } }

  /* Drawers, cupboards, wardrobes, fridge. when: 'open' it starts to open, 'opened', 'shut' it starts to close, 'closed' */
  front(r, when, where) {
    if (!this.awake) return; const to = this.at(where), t = this.ctx.currentTime, big = r.type === 'wardrobe' ? .78 : r.high ? 1.15 : 1, cold = /fridge|freezer/.test(r.name);
    const knock = (at, v, k = 1) => { v *= 1.5; this.ring(to, at, [[150 * big * k, .24, .1], [243 * big * k, .2, .08], [418 * big * k, .13, .05], [760 * big * k, .05, .03]], v, .9); this.puff(to, at, { type: 'lowpass', f: [1700 * k, 500], v: .4 * v, d: .016 }); };
    if (cold) { if (when === 'open') { this.puff(to, t, { type: 'lowpass', f: [900, 240], v: .3, a: .012, d: .03, b: 'pink' }); this.ring(to, t + .03, [[128, .2, .09], [204, .08, .06]], .8, .7); this.clink(to, t + .1, 3, .018); } else if (when === 'closed') { this.ring(to, t, [[74, .34, .16], [131, .2, .1]], .9, .85); this.puff(to, t, { type: 'lowpass', f: [620, 200], v: .22, a: .004, d: .04, b: 'pink' }); this.clink(to, t + .01, 4, .022); } return; }
    if (!r.hinge) { // runners: a soft rolling, then a stop
      if (when === 'open' || when === 'shut') { const g = this.puff(to, t, { f: [620, when === 'open' ? 980 : 700], q: .8, v: .12, a: .09, hold: .32, d: .07, b: 'pink' }), o = this.ctx.createOscillator(), k = this.ctx.createGain(); o.frequency.value = near(31, .1); k.gain.value = .04; o.connect(k).connect(g.gain); o.start(t); o.stop(t + .7); if (when === 'open') knock(t, .16, 1.5); if (r.id === 'kitchen-4') this.clink(to, t + .12, 7, .011, [3000, 6200]); else if (/^kitchen-[238]$/.test(r.id)) this.clink(to, t + .15, 3, .013, [1300, 2600]); }
      else if (when === 'opened') knock(t, .22, 1.25); else { knock(t, .55); if (r.id === 'kitchen-4') this.clink(to, t, 6, .016, [3000, 6200]); } return; }
    if (when === 'open') { knock(t, .2, 1.6); this.puff(to, t + .03, { f: [300, 520], q: .5, v: .07, a: .2, hold: .1, d: .14, b: 'pink' }); if (r.type === 'wardrobe' && Math.random() < .5) this.creak(to, t + .16, .012); }
    else if (when === 'shut') this.puff(to, t, { f: [480, 280], q: .5, v: .06, a: .25, hold: .1, d: .1, b: 'pink' }); else if (when === 'closed') { knock(t, .7); knock(t + .047, .2, 1.1); }
  }
  // Doors of the rooms: a latch, the leaf, a thud. Sliding doors roll.
  door(slides, when, where) {
    if (!this.awake) return; const to = this.at(where), t = this.ctx.currentTime, latch = (at, v) => { this.ring(to, at, [[1480, .1, .03], [2390, .07, .022], [3720, .03, .014]], v); this.puff(to, at, { f: [3000], q: 1, v: .06 * v, d: .006 }); };
    if (slides) { if (when === 'open' || when === 'shut') { this.puff(to, t, { f: [240, 340], q: .6, v: .2, a: .1, hold: .25, d: .07, b: 'pink' }); this.puff(to, t, { f: [1300, 1900], q: .7, v: .07, a: .08, hold: .28, d: .05, b: 'pink' }); } else this.ring(to, t, [[104, .26, .11], [187, .12, .08], [620, .03, .04]], .8, .9); return; }
    if (when === 'open') { latch(t, .7); latch(t + .055, .4); this.puff(to, t + .05, { f: [240, 420], q: .5, v: .09, a: .2, hold: .05, d: .13, b: 'pink' }); } else if (when === 'closed') { this.ring(to, t, [[88, .26, .17], [143, .22, .12], [262, .14, .07], [480, .05, .04]], .8, .88); this.puff(to, t, { type: 'lowpass', f: [900, 300], v: .16, d: .025 }); latch(t + .012, .9); }
  }

  /* Where you stand. open: how much of the outdoors reaches you, pan: from which side, hall and tile: echo, fridge: how near it hums */
  place(w, soft = .25) { this.where = w; if (!this.ctx) return; const t = this.ctx.currentTime, go = (p, v) => p.setTargetAtTime(v, t, Math.max(.001, soft)), o = Math.min(1, w.open); go(this.airVol.gain, .04 + .36 * o); go(this.airDull.frequency, 260 * 36 ** Math.min(1, o * 1.15)); go(this.airPan.pan, w.pan * (1 - o * .6)); go(this.toHall.gain, w.hall * .55); go(this.toRoom.gain, (.16 + w.tile * .3) * (1 - w.hall) * (1 - .85 * o)); go(this.hum.gain, .009 * w.fridge); }

  // Keeps breeze, birds and music laid out up to the given time
  plan(until) {
    while (this.nextGust < until) { const t = this.nextGust, g = .35 + .65 * Math.random() ** 1.6, d = near(1.7, .5); this.wind.gain.setTargetAtTime(.18 + .5 * g, t, d * .6); this.leaves.gain.setTargetAtTime(.008 + .075 * g * g, t + .2, d * .5); this.nextGust += d; }
    while (this.nextBird < until) { const t = this.nextBird, n = 2 + Math.random() * 4 | 0, f = near(3300, .22), kind = Math.random() < .5, v = .012 + Math.random() * .03; for (let i = 0; i < n; i++) this.chirp(t + i * near(kind ? .17 : .28, .15), f * near(1, .05), kind, v); this.nextBird += 3 + Math.random() * 9; }
    while (this.nextBar < until) { this.playBar(this.bar++, this.nextBar); this.nextBar += 7; }
  }
  chirp(t, f, kind, v) { const c = this.ctx, o = c.createOscillator(), g = c.createGain(), d = kind ? .09 : .16; o.frequency.setValueAtTime(f * (kind ? .82 : 1.12), t); o.frequency.exponentialRampToValueAtTime(f * (kind ? 1.16 : .86), t + d * .55); o.frequency.exponentialRampToValueAtTime(f * (kind ? .95 : 1.04), t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + d * .25); g.gain.linearRampToValueAtTime(0, t + d); o.connect(g).connect(this.airDull); o.start(t); o.stop(t + d + .01); }
  // One bar is 7 seconds and one chord. The tune is a slow walk over five notes; each fourth bar answers the first.
  playBar(n, t) {
    const c = this.ctx, chord = CHORDS[n % 4]; chord.forEach((s, i) => { for (const off of [-4, 4]) { const o = c.createOscillator(), g = c.createGain(); o.type = i ? 'triangle' : 'sine'; o.frequency.value = HZ(s); o.detune.value = off; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime([.05, .036, .03, .022][i], t + 2.6); g.gain.setValueAtTime([.05, .036, .03, .022][i], t + 5.6); g.gain.linearRampToValueAtTime(0, t + 9.4); o.connect(g).connect(this.pad); o.start(t); o.stop(t + 9.5); } });
    if (n % 4 === 0 || !this.tune) { this.tune = []; let p = 2 + Math.random() * 4 | 0; for (const b of [0, .875, 1.75, 3.5, 4.375, 5.25]) { if (b && Math.random() < .28) continue; p = Math.max(-1, Math.min(8, p + [-2, -1, -1, 1, 1, 2][Math.random() * 6 | 0])); this.tune.push([b, p]); } }
    if (n % 8 === 7) return; for (const [b, p] of this.tune) { if (n % 4 === 2 && b > 3) continue; this.pluck(t + b + .01 + Math.random() * .025, NOTE(p - (n % 4 === 1 ? 1 : 0)), near(.085, .25)); } if (n % 4 === 3) this.pluck(t + 5.25, NOTE(5), .05);
  }
  pluck(t, f, v) { this.ring(this.pluckTo, t, [[f, 1, 2.6], [f * 2.001, .28, 1.5], [f * 3.01, .1, .7], [f * 5.42, .05, .16]], v); this.puff(this.pluckTo, t, { f: [f * 4], q: 1.2, v: v * .12, d: .006 }); }
}

// How much of the outdoors reaches a place, and from which side. list: [x, z, how open], blocked(x, z): is a wall in between
export function outdoorsAt(list, x, z, yaw, blocked) { let open = 0, side = 0; for (const [a, b, k] of list) { const dx = a - x, dz = b - z, d = Math.hypot(dx, dz), g = k / (1 + (d / 2.4) ** 2) * (blocked(a, b) ? .22 : 1); open += g; side += g * (dx * Math.cos(yaw) - dz * Math.sin(yaw)) / Math.max(d, .4); } return { open: Math.min(1, open), pan: open ? side / open : 0 }; }
