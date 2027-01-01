// Baked light. unwrap() gives every surface its own place on the light maps. The home is cut into flat pieces in a fixed order,
// so the page and the bake agree piece by piece, and only a small table of places has to travel with the pictures.
import * as THREE from 'three';

export const RES = { shell: .02, things: .02, doors: .025, unseen: .2 };

// Cut one mesh into pieces that face one of six ways. Returns the pieces and a mesh whose corners belong to one piece each.
export function cut(geo, joinByPlace, o = 1) {
  const p = geo.attributes.position.array, n = geo.attributes.normal.array, uv = geo.attributes.uv.array, tint = geo.attributes.color?.array, I = geo.index.array, nt = I.length / 3, nv = p.length / 3;
  const face = new Uint8Array(nt), up = new Int32Array(nt).map((_, i) => i), find = a => { while (up[a] !== a) a = up[a] = up[up[a]]; return a; };
  const place = new Int32Array(nv).map((_, i) => i);
  if (joinByPlace) { const seen = new Map(); for (let i = 0; i < nv; i++) { const k = (Math.round((p[i * 3] + o) * 2e3) * 65536 + Math.round((p[i * 3 + 1] + o) * 2e3)) * 65536 + Math.round((p[i * 3 + 2] + o) * 2e3); if (seen.has(k)) place[i] = seen.get(k); else seen.set(k, i); } }
  const at = new Map();
  for (let t = 0; t < nt; t++) {
    const [a, b, c] = [I[t * 3] * 3, I[t * 3 + 1] * 3, I[t * 3 + 2] * 3], ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
    const N = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx], s = [Math.abs(N[0]) * 1.004, Math.abs(N[1]) * 1.011, Math.abs(N[2])], ax = s[1] >= s[0] && s[1] >= s[2] ? 1 : s[0] >= s[2] ? 0 : 2;
    face[t] = ax * 2 + (N[ax] < 0 ? 1 : 0);
    for (let k = 0; k < 3; k++) { const key = place[I[t * 3 + k]] * 6 + face[t], o = at.get(key); if (o === undefined) at.set(key, t); else { const x = find(t), y = find(o); if (x !== y) up[Math.max(x, y)] = Math.min(x, y); } }
  }
  const id = new Map(), charts = [], P = [], N = [], U = [], J = [], C = [], K = [], made = new Map();
  for (let t = 0; t < nt; t++) {
    const root = find(t); let c = id.get(root); if (c === undefined) { c = charts.length; id.set(root, c); const ax = face[t] >> 1; charts.push({ ax, sg: face[t] % 2 ? -1 : 1, u: ax === 0 ? 2 : 0, v: ax === 1 ? 2 : 1, lo: [1e9, 1e9, 1e9], hi: [-1e9, -1e9, -1e9] }); }
    const h = charts[c];
    for (let k = 0; k < 3; k++) { const i = I[t * 3 + k], key = i * 8 + 0 + c * nv * 8; let j = made.get(key);
      if (j === undefined) { j = P.length / 3; made.set(key, j); C.push(c); for (let a = 0; a < 3; a++) { const v = p[i * 3 + a]; P.push(v); N.push(n[i * 3 + a]); if (v < h.lo[a]) h.lo[a] = v; if (v > h.hi[a]) h.hi[a] = v; } U.push(uv[i * 2], uv[i * 2 + 1]); if (tint) K.push(tint[i * 3], tint[i * 3 + 1], tint[i * 3 + 2]); }
      J.push(j); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); if (tint) g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); g.setIndex(J);
  return { geo: g, charts, of: C };
}

// Every baked mesh in a fixed order: [mesh, group]
export const baked = parts => [...parts.walls, ...parts.floor, ...parts.ceiling].map(m => [m, 'shell']).concat(parts.things.filter(m => m.name !== 'things glass').map(m => [m, 'things']));
export const leafMeshes = parts => parts.doors.flatMap((d, i) => d.meshes.filter(m => !/glass/.test(m.userData.mat)).map(m => [m, i]));

// Places in pixels to texture coordinates. A place is [x, y, w, h]; the surface runs from the middle of its first dot to the middle
// of its last, so that it never picks up light from the piece beside it.
export function coords(cutMesh, places, size, first = 0) {
  const { geo, charts, of } = cutMesh, p = geo.attributes.position.array, out = new Float32Array(of.length * 2);
  for (let i = 0; i < of.length; i++) { const c = charts[of[i]], q = (first + of[i]) * 4; [c.u, c.v].forEach((a, k) => { const len = c.hi[a] - c.lo[a], f = len > 1e-6 ? (p[i * 3 + a] - c.lo[a]) / len : .5; out[i * 2 + k] = (places[q + k] + .5 + f * (places[q + 2 + k] - 1)) / size; }); }
  return out;
}
export const pixels = (len, res) => Math.max(1, Math.ceil(len / res + .6 - 1e-3));

// How finely a piece is baked, in metres per dot. Faces nobody can see from inside get very few dots.
export function fineness(plan, h, group, mat) {
  if (group === 'things') return mat === 'black' ? .035 : mat === 'steel' ? .035 : RES.things;
  if (group === 'doors') return mat === 'walnut' ? RES.doors : .05;
  const mid = h.lo.map((v, a) => (v + h.hi[a]) / 2); if (h.ax === 1 && ((h.sg < 0 && mid[1] < .001) || (h.sg > 0 && mid[1] > 2.95))) return RES.unseen;
  const seen = [...plan.rooms, ...plan.outside, ...plan.doors, ...plan.windows].some(({ box: b }) => { const e = [0, 0, 0]; e[h.ax] = h.sg * .02; return h.hi[0] + e[0] > b[0] + .004 && h.lo[0] + e[0] < b[2] - .004 && h.hi[2] + e[2] > b[1] + .004 && h.lo[2] + e[2] < b[3] - .004; });
  return seen ? RES.shell : RES.unseen;
}

// room = the box of the room you stand in: only things inside it mirror that room, the rest mirror the average of their own light.
// Bright windows against dark frames would leave stair-steps, because edges are averaged before the exposure is set.
// So brightness is squeezed while drawing off screen, and opened out again (expand) when it is read.
THREE.ShaderChunk.colorspace_fragment += '\n#ifndef TONE_MAPPING\ngl_FragColor.rgb=max(gl_FragColor.rgb,vec3(0.))/(1.+4.*max(0.,max(gl_FragColor.r,max(gl_FragColor.g,gl_FragColor.b))));\n#endif';
const EXPAND = 'vec3 expand(vec3 c){return c/max(1.-4.*max(c.r,max(c.g,c.b)),.006);}\n';
// Shared by every material: on = baked light (walking) or plain light (seen from above); mirror = what the floor reflects.
export const glow = { on: { value: 0 }, map: { value: null }, lobby: { value: null }, open: { value: null }, mirror: { value: null }, deep: { value: null }, mirrorAt: { value: new THREE.Matrix4() }, mirrorOn: { value: 0 }, eye: { value: new THREE.Vector4() }, room: { value: new THREE.Vector4() } };

// Let a standard material take its bounced light and skylight from the map. kind: '' still thing, 'floor', 'leaf' (a door: two maps, shut and open).
// indoor: part of the lobby, which has its own map and never sees the sun; 'open': part of something that opens, with a map of its own.
export function lit(m, kind = '', indoor = false) {
  const before = m.onBeforeCompile, key = m.customProgramCacheKey?.() ?? '', pose = { value: 0 };
  m.defines = { ...m.defines, ['LIT' + (kind || 'still').toUpperCase()]: 1, ...(indoor === 'open' ? { INSIDE: 1 } : indoor ? { INDOOR: 1 } : {}) };
  m.onBeforeCompile = (s, r) => {
    before.call(m, s, r); Object.assign(s.uniforms, { uOn: glow.on, tL: indoor === 'open' ? glow.open : indoor ? glow.lobby : glow.map, tM: glow.mirror, tD: glow.deep, uMM: glow.mirrorAt, uMO: glow.mirrorOn, uEye: glow.eye, uRoom: glow.room, uPose: pose });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 uv1,uv2;centroid varying vec2 vL1,vL2;\n#ifdef INSIDE\nattribute float sunny;varying float vSun;\n#endif\nvarying vec4 vMir;varying vec3 vWp;uniform mat4 uMM;').replace('#include <project_vertex>', '#include <project_vertex>\n#ifdef INSIDE\nvSun=sunny;\n#endif\nvL1=uv1;vL2=uv2;vWp=(modelMatrix*vec4(transformed,1.)).xyz;vMir=uMM*vec4(vWp,1.);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n\n#ifdef INSIDE\nvarying float vSun;\n#endif\nuniform sampler2D tL,tM,tD;uniform float uMO,uPose;uniform vec4 uEye,uRoom;centroid varying vec2 vL1,vL2;varying vec4 vMir;varying vec3 vWp;\nuniform float uOn;\n' + EXPAND + MIRROR)
      .replace('#include <lights_fragment_maps>', `
        #ifdef INDOOR
        reflectedLight.directDiffuse*=1.-uOn;reflectedLight.directSpecular*=1.-uOn;
        #endif
        vec3 lm=texture2D(tL,vL1).rgb;
        #ifdef LITLEAF
        lm=mix(lm,texture2D(tL,vL2).rgb,uPose);
        #endif
        irradiance+=lm*PI*uOn; iblIrradiance+=getIBLIrradiance(geometryNormal)*(1.-uOn);
        vec3 room=getIBLRadiance(geometryViewDir,geometryNormal,material.roughness);if(uOn>.5)room=expand(room);
        #ifdef INSIDE // sunlight on the things inside is part of their map
        reflectedLight.directDiffuse*=mix(1.,vSun,uOn);reflectedLight.directSpecular*=mix(1.,vSun,uOn);
        room=mix(room,min(room,lm*3.),uOn); // deep in a cupboard nothing mirrors the bright room
        #endif
        vec2 away=max(uRoom.xy-vWp.xz,vWp.xz-uRoom.zw);
        room=mix(room,lm,uOn*max(smoothstep(.05,.3,max(away.x,away.y)),smoothstep(.4,.7,material.roughness)));
        #ifdef LITFLOOR
        if(uMO>.5&&vWp.y<.02&&vWp.y>-.02){vec3 up=inverseTransformDirection(geometryNormal,viewMatrix);if(up.y>.8)room=mirror(up,material.roughness);}
        #endif
        radiance+=room;`);
  };
  m.customProgramCacheKey = () => key + 'lit' + kind; m.userData.pose = pose; m.needsUpdate = true; return m;
}
// The floor's reflection is the room itself, drawn upside down. The farther the reflected thing is from the floor, the softer it gets.
const MIRROR = `
float mirrorDepth(vec2 u){float z=texture2D(tD,u).r*2.-1.;return 2.*uEye.x*uEye.y/(uEye.y+uEye.x-z*(uEye.y-uEye.x));}
vec3 mirror(vec3 n,float rough){
 vec2 u=vMir.xy/vMir.w+n.xz*.05;float near=vMir.w,D=0.;vec2 px=1./vec2(textureSize(tM,0));
 for(int i=0;i<4;i++){float a=float(i)*1.5708+.6;D+=1./max(near,mirrorDepth(u+vec2(cos(a),sin(a))*px*9.));}
 float far=4./D,r=clamp((far-near)/far,0.,1.)*rough*.42*uEye.z+.6,lod=max(0.,log2(r*.42));
 vec3 c=vec3(0.);float turn=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)*6.283,w=0.;
 for(int i=0;i<16;i++){float q=(float(i)+.5)/16.,a=float(i)*2.4+turn*.4,k=1.-.6*q;c+=min(expand(textureLod(tM,u+vec2(cos(a),sin(a))*sqrt(q)*r*px,lod).rgb),vec3(12.))*k;w+=k;}
 return c/w;}
`;

const FLAT = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), alone = new THREE.Scene(), plainCam = new THREE.Camera(); quad.frustumCulled = false; alone.add(quad);
const pass = (R, mat, target) => { quad.material = mat; R.setRenderTarget(target); R.render(alone, plainCam); };
const shader = (uniforms, fragmentShader, o = {}) => new THREE.ShaderMaterial({ uniforms, vertexShader: FLAT, fragmentShader: 'precision highp float;varying vec2 u;' + fragmentShader, depthTest: false, depthWrite: false, ...o });

// Fetch the light maps and unpack them on the graphics card. The first picture holds brightness in 16 bits, as steps of a stop; the second holds colour.
export async function loadLight(R, parts, lobby, open, progress = () => {}) {
  const [table, near, inner] = await Promise.all(['./light-places.json', './lobby-places.json', './open-places.json'].map(async f => (await fetch(f)).json())), S = table.size, places = table.places, bytes = table.bytes + near.bytes + inner.bytes;
  let got = 0; const fetched = async f => { // read piece by piece, so the page can show how far it is
    const r = await fetch(f); if (!r.ok) throw new Error(f + ' is missing'); if (!r.body?.getReader) return URL.createObjectURL(await r.blob());
    const d = r.body.getReader(), all = []; for (;;) { const { done, value } = await d.read(); if (done) break; all.push(value); got += value.length; progress(Math.min(1, got / bytes)); } return URL.createObjectURL(new Blob(all, { type: 'image/png' })); };
  const take = async f => { const u = await fetched(f), t = await new THREE.TextureLoader().loadAsync(u); URL.revokeObjectURL(u); t.colorSpace = THREE.NoColorSpace; t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.flipY = true; return t; };
  const [a, b, a2, b2, a3, b3] = await Promise.all(['./light-level.png', './light-colour.png', './lobby-level.png', './lobby-colour.png', './open-level.png', './open-colour.png'].map(take));
  // Same home as the one that was baked? Every piece must have the size it had then.
  const list = [], add = (m, g, mat) => { const c = cut(m.geometry, g === 'shell'); list.push([m, g, mat, c]); return c.charts.length; };
  let n = 0; const first = []; for (const [m, g] of baked(parts)) { first.push(n); n += add(m, g, m.userData.mat); }
  const doors = leafMeshes(parts), dc = doors.map(([m]) => cut(m.geometry, false)), one = dc.reduce((s, c) => s + c.charts.length, 0);
  if ((n + one * 2) * 4 !== places.length) throw new Error('The home has changed since its light was baked');
  const near1 = lobby.reduce((s, [, c]) => s + c.charts.length, 0); if (near1 * 4 !== near.places.length) throw new Error('The lobby has changed since its light was baked');
  const twice = m => m.userData.role === 'face' ? 2 : 1, near2 = open.reduce((s, [m, c]) => s + c.charts.length * twice(m), 0); if (near2 * 4 !== inner.places.length) throw new Error('The cupboards have changed since their light was baked');
  const unpack = (a, b, S, table) => { const rt = new THREE.WebGLRenderTarget(S, S, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  const q = shader({ a: { value: a }, b: { value: b } }, `uniform sampler2D a,b;void main(){vec3 l=floor(texture2D(a,u).rgb*255.+.5),c=texture2D(b,u).rgb;float y=exp2((l.r*256.+l.g)/${table.steps.toFixed(1)}-${table.low.toFixed(1)});vec3 k=c*c;k/=max(dot(k,vec3(.2126,.7152,.0722)),1e-4);gl_FragColor=vec4(k*y,1.);}`, { toneMapped: false });
  pass(R, q, rt); R.setRenderTarget(null); a.dispose(); b.dispose(); q.dispose(); return rt.texture; };
  glow.map.value = unpack(a, b, S, table); glow.lobby.value = unpack(a2, b2, near.size, near); glow.open.value = unpack(a3, b3, inner.size, inner);
  { let f = 0, q = 0; for (const [m, c] of open) { const role = m.userData.role, live = role === 'case' ? c.charts.map((_, i) => +inner.sunny[q + i]) : null; if (live) q += live.length; c.geo.setAttribute('sunny', new THREE.BufferAttribute(Float32Array.from(c.of, k => live ? live[k] : role === 'face' ? 1 : 0), 1)); }
    for (const [m, c] of open) for (let k = 0; k < twice(m); k++) { c.geo.setAttribute(k ? 'uv2' : 'uv1', new THREE.BufferAttribute(coords(c, inner.places, inner.size, f), 2)); f += c.charts.length; if (!k) { m.geometry.dispose(); m.geometry = c.geo; } } }
  { let f = 0; for (const [m, c] of lobby) { c.geo.setAttribute('uv1', new THREE.BufferAttribute(coords(c, near.places, near.size, f), 2)); f += c.charts.length; m.geometry.dispose(); m.geometry = c.geo; } }
  const uvOf = (c, f) => new THREE.BufferAttribute(coords(c, places, S, f), 2);
  list.forEach(([m, , , c], i) => { c.geo.setAttribute('uv1', uvOf(c, first[i])); m.geometry.dispose(); m.geometry = c.geo; });
  let k = n; doors.forEach(([m], i) => { const c = dc[i]; c.geo.setAttribute('uv1', uvOf(c, k)); c.geo.setAttribute('uv2', uvOf(c, k + one)); k += c.charts.length; m.geometry.dispose(); m.geometry = c.geo; });
}

// Wide lenses stretch things near the edge. bend > 0 folds the picture round the viewer a little (a Panini projection):
// upright lines stay upright and furniture keeps its shape. out = half size of the picture at distance 1, src = what the 3D camera must cover for it.
export const optics = { out: new THREE.Vector2(1, 1), src: new THREE.Vector2(1, 1), bend: { value: 0 } };
export function unbend(x, y) { // a place on the screen (-1 to 1) to the same thing's place in the 3D camera's picture
  const d = optics.bend.value, h = x * optics.out.x, v = y * optics.out.y; if (d < .001) return [h / optics.src.x, v / optics.src.y];
  const k = h * h / (d + 1) ** 2, c = (-k * d + Math.sqrt(k * k * d * d - (k + 1) * (k * d * d - 1))) / (k + 1), S = (d + 1) / (d + c); return [h / S / c / optics.src.x, v / S / c / optics.src.y];
}
export function setLens(eye, tall, aspect, bend) {
  optics.out.set(tall * aspect, tall); optics.src.set(1, 1); optics.bend.value = bend; const [x, y] = unbend(1, 1); optics.src.set(x, y);
  eye.fov = Math.atan(y) * 360 / Math.PI; eye.aspect = x / y; eye.updateProjectionMatrix(); return Math.atan(x); // half the angle seen from left to right
}

// A camera: draws the floor's reflection, then the view in full brightness range, measures it, and lets the exposure follow like an eye or a phone camera.
export class Lens {
  constructor(R, small, under) { // under: a dark sheet around the home at floor level, so that no sky shines in below the walls
    this.under = under; this.R = R; this.small = small; this.size = new THREE.Vector2(); this.upside = new THREE.PerspectiveCamera(); this.fresh = true;
    const half = (w, h, o = {}) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, ...o });
    this.view = half(4, 4, { samples: small ? 2 : 4 }); this.mirror = half(4, 4, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); this.mirror.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
    this.grid = half(32, 32, { depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); this.ev = [0, 1].map(() => half(1, 1, { depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }));
    const L = EXPAND + 'float lum(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}';
    this.measure = shader({ t: { value: this.view.texture } }, L + 'uniform sampler2D t;void main(){float s=0.;for(int i=0;i<16;i++)s+=log2(max(lum(expand(texture2D(t,u+(vec2(float(i%4),float(i/4))-1.5)/128.).rgb)),2e-4));vec2 c=(u-vec2(.5,.47))*vec2(1.5,1.7);gl_FragColor=vec4(s/16.,.25+exp(-dot(c,c)*2.2),0.,1.);}');
    // Bright windows count for less, as in a phone's metering. Part way between the scene's own brightness and a full correction, so a dim room still looks dim.
    this.follow = shader({ t: { value: this.grid.texture }, was: { value: null }, k: { value: 1 } }, 'uniform sampler2D t,was;uniform float k;void main(){float s=0.,w=0.;for(int i=0;i<32;i++)for(int j=0;j<32;j++){vec4 q=texelFetch(t,ivec2(i,j),0);s+=q.r*q.g;w+=q.g;}float m=s/w;s=w=0.;for(int i=0;i<32;i++)for(int j=0;j<32;j++){vec4 q=texelFetch(t,ivec2(i,j),0);float k=q.g/(1.+exp2(1.6*(q.r-m-1.2)));s+=q.r*k;w+=k;}float l=s/w,e=clamp(-1.25-l*.86,-2.2,7.6),o=texelFetch(was,ivec2(0),0).r;gl_FragColor=vec4(mix(o,e,k),l,0.,1.);}');
    this.print = shader({ t: { value: this.view.texture }, ev: { value: null }, uO: { value: optics.out }, uS: { value: optics.src }, uD: optics.bend }, EXPAND + 'uniform sampler2D t,ev;uniform vec2 uO,uS;uniform float uD;vec2 lens(vec2 q){vec2 h=q*uO;if(uD<.001)return h/uS;float k=h.x*h.x/((uD+1.)*(uD+1.)),c=(-k*uD+sqrt(k*k*uD*uD-(k+1.)*(k*uD*uD-1.)))/(k+1.),S=(uD+1.)/(uD+c);return h/(S*c)/uS;}float n(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}void main(){vec2 q=lens(u*2.-1.)*.5+.5,e=max(fwidth(q)-1./vec2(textureSize(t,0)),0.)*.3;vec3 c=uD<.001?texture2D(t,q).rgb:.25*(texture2D(t,q+e).rgb+texture2D(t,q-e).rgb+texture2D(t,q+vec2(e.x,-e.y)).rgb+texture2D(t,q-vec2(e.x,-e.y)).rgb);gl_FragColor=vec4(expand(c)*exp2(texelFetch(ev,ivec2(0),0).r),1.);\n#include <tonemapping_fragment>\nvec3 g=pow(max(gl_FragColor.rgb,0.),vec3(1.2))*1.12;gl_FragColor.rgb=mix(vec3(dot(g,vec3(.2126,.7152,.0722))),g,1.06);\n#include <colorspace_fragment>\ngl_FragColor.rgb+=(n(gl_FragCoord.xy)-.5)/255.;}');
  }
  draw(scene, eye, floors, dt, sharp = .5, extra = 1) { // extra: finer picture for wide lenses, whose middle is enlarged
    const R = this.R, s = R.getDrawingBufferSize(this.size), w = Math.round(s.x * Math.min(extra, optics.src.x / optics.out.x)), h = Math.round(s.y * Math.min(extra, optics.src.y / optics.out.y)); if (this.view.width !== w || this.view.height !== h) this.view.setSize(w, h);
    const mw = Math.max(64, Math.round(s.x * sharp)), mh = Math.max(64, Math.round(s.y * sharp)); if (this.mirror.width !== mw || this.mirror.height !== mh) this.mirror.setSize(mw, mh);
    // Upside-down view through the floor (y = 0)
    eye.updateMatrixWorld(); const c = this.upside, p = eye.position, d = eye.getWorldDirection(new THREE.Vector3()), up = new THREE.Vector3(0, 1, 0).applyQuaternion(eye.quaternion);
    c.position.set(p.x, -p.y, p.z); c.up.set(up.x, -up.y, up.z); c.lookAt(p.x + d.x, -p.y - d.y, p.z + d.z); c.projectionMatrix.copy(eye.projectionMatrix); c.projectionMatrixInverse.copy(eye.projectionMatrixInverse); c.near = eye.near; c.far = eye.far; c.updateMatrixWorld();
    glow.mirrorAt.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse); glow.eye.value.set(eye.near, eye.far, mh * .5 * eye.projectionMatrix.elements[5], 0);
    glow.mirrorOn.value = 0; glow.mirror.value = glow.deep.value = null; this.skip ??= (() => { const a = [...floors]; scene.traverse(o => { if (o.userData.plain) a.push(o); }); return a; })(); const shown = this.skip.map(m => m.visible); this.skip.forEach(m => { m.visible = false; }); this.under.visible = true; R.setRenderTarget(this.mirror); R.clear(); R.render(scene, c); this.under.visible = false; this.skip.forEach((m, i) => { m.visible = shown[i]; });
    glow.mirror.value = this.mirror.texture; glow.deep.value = this.mirror.depthTexture; glow.mirrorOn.value = 1; R.setRenderTarget(this.view); R.clear(); R.render(scene, eye);
    pass(R, this.measure, this.grid); this.follow.uniforms.was.value = this.ev[0].texture; this.follow.uniforms.k.value = this.fresh ? 1 : 1 - Math.exp(-dt * 3.2); pass(R, this.follow, this.ev[1]); this.ev.reverse(); this.fresh = false;
    this.print.uniforms.ev.value = this.ev[0].texture; pass(R, this.print, null);
  }
}

// What shiny things reflect: the room you are standing in, photographed once in all directions.
export class Rooms {
  constructor(R, scene) { this.R = R; this.scene = scene; this.kept = {}; this.gen = new THREE.PMREMGenerator(R); }
  at(id, x, y, z) {
    if (this.kept[id]) return this.kept[id]; const { R, scene } = this, rt = new THREE.WebGLCubeRenderTarget(128, { type: THREE.HalfFloatType }), c = new THREE.CubeCamera(.06, 1200, rt), k = scene.environmentIntensity, on = glow.mirrorOn.value;
    glow.mirrorOn.value = 0; scene.environmentIntensity = 0; c.position.set(x, y, z); c.update(R, scene); scene.environmentIntensity = k; glow.mirrorOn.value = on; const t = this.gen.fromCubemap(rt.texture).texture; rt.dispose(); return this.kept[id] = t;
  }
}
