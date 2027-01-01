// Four textures, drawn on the graphics card when the page opens, and the materials made from them.
// Each texture holds data, not colour: r = tone, g = second colour (veins, pores, flecks, gaps), b = slow drift, a = height.
import * as THREE from 'three';
import { lit, glow } from './light.js';

const NOISE = `
precision highp float; precision highp int; varying vec2 vUv;
float H(ivec2 p,int s){uint h=uint(p.x)*374761393u+uint(p.y)*668265263u+uint(s)*2246822519u;h=(h^(h>>13))*1274126177u;h^=h>>16;return float(h&0xffffffu)/16777215.;}
ivec2 W(ivec2 p,ivec2 q){return ((p%q)+q)%q;}
float N(vec2 u,ivec2 f,int s){vec2 x=u*vec2(f);ivec2 i=ivec2(floor(x));vec2 t=fract(x);t=t*t*t*(t*(t*6.-15.)+10.);
 return mix(mix(H(W(i,f),s),H(W(i+ivec2(1,0),f),s),t.x),mix(H(W(i+ivec2(0,1),f),s),H(W(i+ivec2(1,1),f),s),t.x),t.y);}
float F(vec2 u,ivec2 f,int o,int s){float a=.5,r=0.,n=0.;for(int i=0;i<o;i++){r+=a*N(u,f,s+i);n+=a;a*=.52;f*=2;}return r/n;}
`;
const DRAW = {
  // Ivory marble, 3.6 m along the slab and 1.8 m across, so one slab never repeats itself
  marble: [2048, 2048, `vec2 w=vec2(F(vUv,ivec2(4,2),6,1),F(vUv,ivec2(4,2),6,11))-.5,q=vUv+w*vec2(.12,.24);
    float cloud=smoothstep(.3,.7,F(q,ivec2(6,3),7,21)),haze=smoothstep(.35,.65,F(vUv+w*.1,ivec2(3,2),4,25));
    float a=abs(F(q+w*.12,ivec2(3,2),7,31)-.5),b=abs(F(q,ivec2(8,5),6,41)-.5),fade=smoothstep(.4,.58,F(vUv,ivec2(3,2),3,51)),fade2=smoothstep(.5,.64,F(vUv,ivec2(6,3),3,61));
    float g=fade*(.85*(1.-smoothstep(.0005,.0042,a))+.28*(1.-smoothstep(0.,.035,a)))+fade2*(.42*(1.-smoothstep(.0005,.0045,b))+.1*(1.-smoothstep(0.,.03,b)));
    float fine=F(vUv,ivec2(320,160),3,71);
    o=vec4(clamp(cloud*.5+haze*.32+fine*.18,0.,1.),clamp(g*(.65+.7*fine),0.,1.),F(vUv,ivec2(2),3,81),.5+.5*(fine-.5));`],
  // Wood, 2.4 m along the grain and 0.6 m across
  wood: [2048, 1024, `float w=F(vUv,ivec2(2,2),2,1)-.5,w2=F(vUv,ivec2(5,14),2,9)-.5;
    float q=vUv.y*11.+w*6.+w2*.3+.25*sin(6.28318*(vUv.y*3.+vUv.x));float ring=.5+.5*sin(6.28318*q);ring=pow(ring,1.7);
    float fib=N(vUv,ivec2(22,420),3)*.6+N(vUv,ivec2(60,512),4)*.4;
    float pore=smoothstep(.70,.86,N(vUv,ivec2(64,500),5))*(.35+.65*ring);
    float ray=N(vUv,ivec2(7,60),6);
    o=vec4(clamp(.1+.36*ring+.34*fib+.24*ray-.04,0.,1.),pore,F(vUv,ivec2(2,4),3,7),clamp(.62+.2*fib-.6*pore,0.,1.));`],
  // Stone grain and flecks, 0.5 x 0.5 m
  stone: [1024, 1024, `float g=0.;for(int L=0;L<3;L++){ivec2 f=L==0?ivec2(70):L==1?ivec2(150):ivec2(290);vec2 x=vUv*vec2(f);ivec2 i=ivec2(floor(x));
     for(int a=-1;a<=1;a++)for(int b=-1;b<=1;b++){ivec2 c=i+ivec2(a,b),k=W(c,f);float h=H(k,90+L);if(h>(L==0?.13:L==1?.22:.3))continue;
      vec2 d=x-vec2(c)-.2-.6*vec2(H(k,91+L),H(k,95+L));float t=H(k,99+L)*3.14;d=mat2(cos(t),sin(t),-sin(t),cos(t))*d;d.x*=1.+H(k,103+L);
      float s=1.-smoothstep(.18,.42,length(d)+.25*(N(vUv,f*3,107)-.5));g=max(g,s*(.35+.65*H(k,111+L)));}}
    float m=F(vUv,ivec2(34),5,1),fine=F(vUv,ivec2(128),3,8);o=vec4(m,g,F(vUv,ivec2(5),4,16),clamp(.5+(F(vUv,ivec2(20),6,24)-.5)*1.1+(fine-.5)*.5,0.,1.));`],
  // Plain weave, 128 threads each way
  weave: [1024, 1024, `vec2 x=vUv*128.;x+=.35*(vec2(F(vUv,ivec2(24),3,1),F(vUv,ivec2(24),3,5))-.5);ivec2 i=ivec2(floor(x)),n=ivec2(128);vec2 f=fract(x);
    float up=float(((i.x+i.y)%2+2)%2);vec2 r=sqrt(clamp(1.-pow(abs(f*2.-1.),vec2(2.)),0.,1.));
    float th=up>.5?r.x*(.45+.55*sin(3.1416*f.y)):r.y*(.45+.55*sin(3.1416*f.x));
    float id=up>.5?H(W(ivec2(i.x,0),n),31):H(W(ivec2(i.y,1),n),32);float slub=up>.5?N(vUv,ivec2(128,14),33):N(vUv,ivec2(14,128),34);
    float fuzz=N(vUv,ivec2(400),35);o=vec4(clamp(.5*id+.4*slub+.2*fuzz,0.,1.),1.-smoothstep(.1,.7,th),F(vUv,ivec2(4),4,36),clamp(th*(.75+.35*slub)+.1*fuzz,0.,1.));`],
};

function drawTextures(renderer, small) {
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), scene = new THREE.Scene(), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false; scene.add(quad);
  const out = {}, before = renderer.getRenderTarget();
  for (const [name, [w, h, code]] of Object.entries(DRAW)) {
    const k = small && w > 1024 ? 2 : 1;
    const rt = new THREE.WebGLRenderTarget(w / k, h / k, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: Math.min(8, renderer.capabilities.getMaxAnisotropy()) });
    quad.material = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: NOISE + 'void main(){vec4 o;' + code + 'gl_FragColor=o;}' });
    renderer.setRenderTarget(rt); renderer.render(scene, cam); quad.material.dispose(); out[name] = rt.texture;
  }
  renderer.setRenderTarget(before); return out;
}

// Soft shade where things meet: r = near walls, g = near or under furniture.
function shadeMap(plan, walls) {
  const s = 0.02, x0 = -0.4, z0 = -1, w = 800, h = 432, size = [w * s, h * s];
  const layer = (boxes, rad) => { let m = new Float32Array(w * h);
    for (const b of boxes) for (let j = Math.max(0, Math.round((b[1] - z0) / s)); j < Math.min(h, (b[3] - z0) / s); j++) for (let i = Math.max(0, Math.round((b[0] - x0) / s)); i < Math.min(w, (b[2] - x0) / s); i++) m[j * w + i] = 1;
    for (const r of rad) { const n = new Float32Array(w * h), run = (len, lines, at) => { for (let l = 0; l < lines; l++) { let sum = 0; for (let i = -r; i < len; i++) { if (i + r < len) sum += m[at(l, i + r)]; if (i - r - 1 >= 0) sum -= m[at(l, i - r - 1)]; if (i >= 0) n[at(l, i)] = sum / (2 * r + 1); } } m.set(n); }; run(w, h, (l, i) => l * w + i); run(h, w, (l, i) => i * w + l); }
    return m; };
  const a = layer(walls, [4, 7, 9]), b = layer(plan.furniture.filter(f => !f.flat).map(f => f.box), [2, 4, 6]), d = new Uint8Array(w * h * 4);
  for (let i = 0; i < w * h; i++) { d[i * 4] = a[i] * 255; d[i * 4 + 1] = b[i] * 255; d[i * 4 + 3] = 255; }
  const t = new THREE.DataTexture(d, w, h); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  return { t, rect: new THREE.Vector4(x0, z0, ...size) };
}

const HEAD = `
varying vec2 vM; varying vec3 vW; varying vec3 vG;
uniform sampler2D tS,tO; uniform vec4 uO,uP,uT,uR; uniform vec3 cA,cB,cC,cG; float sRough,sDist; vec2 sO,sId; float sF,sMix;
float h1(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
vec4 tap(vec2 p,vec2 dx,vec2 dy){
#if LAY>0
 return textureGrad(tS,sF*p/uP.xy+sO,sF*dx/uP.xy,sF*dy/uP.xy);
#else
 return mix(textureGrad(tS,p/uP.xy,dx/uP.xy,dy/uP.xy),textureGrad(tS,p/uP.xy+vec2(.381,.617),dx/uP.xy,dy/uP.xy),sMix);
#endif
}
// Distance to the nearest edge of the tile or plank this pixel belongs to
float edge(vec2 p){
#if LAY==1
 vec2 f=p-sId*uT.xy;vec2 d=min(f,uT.xy-f);return min(d.x,d.y);
#elif LAY==2
 vec2 f=vec2(p.x+h1(vec2(sId.y,7.))*uT.x-sId.x*uT.x,p.y-sId.y*uT.y);vec2 d=min(f,uT.xy-f);return min(d.x,d.y);
#else
 return 1.;
#endif
}
float high(vec2 p,vec2 dx,vec2 dy,float soft){float h=tap(p,dx,dy).a*uP.z;
#if LAY>0
 float e=clamp((edge(p)-uT.z*.5)/uT.w,0.,1.);h+=(1.-(1.-e)*(1.-e))*uT.w*.55*soft;
#endif
 return h;}
`;
const BODY = `{
 vec2 p=vM,dx=dFdx(p),dy=dFdy(p);float fw=max(length(dx),length(dy))+1e-6;sMix=smoothstep(.3,.7,vn(p*2.3));sF=1.;sO=vec2(0.);sId=vec2(0.);
#if LAY==1
 sId=floor(p/uT.xy);
#elif LAY==2
 sId.y=floor(p.y/uT.y);sId.x=floor((p.x+h1(vec2(sId.y,7.))*uT.x)/uT.x);
#endif
 float drift=vn(p*.9)*.6+vn(p*2.1+9.)*.4;
#if LAY>0
 sO=vec2(h1(sId+3.),h1(sId+17.));sF=h1(sId+29.)>.5?1.:-1.;drift=h1(sId+41.);
#endif
 vec4 t=tap(p,dx,dy);
 vec3 c=mix(cA,cB,t.r);c=mix(c,cC,t.g*uR.w);c*=1.+(drift-.5)*uP.w;
 sRough=uR.x+(t.r-.5)*uR.y+t.g*uR.z;
#if LAY>0
 float gap=clamp((uT.z*.5+fw*.5-edge(p))/fw,0.,1.)*min(1.,uT.z/fw);c=mix(c,cG,gap);sRough=mix(sRough,.9,gap);
#endif
#ifdef SHELL
 vec4 q=texture2D(tO,(vW.xz-uO.xy+vG.xz*.06)/uO.zw);float k;
 if(vG.y>.5)k=(1.-.62*q.r)*(1.-.62*q.g);
 else if(vG.y<-.5)k=1.-.5*q.r;
 else k=(1.-.42*q.r)*(1.-.4*q.g*smoothstep(1.3,.1,vW.y))*(1.-.2*exp(-vW.y*5.))*(1.-.16*exp(-max(0.,2.9-vW.y)*4.));
 c*=mix(mix(vec3(1.),vec3(k),step(-.05,vW.y))*mix(vec3(1.01,1.,.985),vec3(1.),k),vec3(1.),uOn);
#else
 c*=1.-.3*exp(-max(0.,vW.y)*9.)*step(vG.y,.5)*(1.-uOn);
#endif
 diffuseColor.rgb=c;
}`;
const BUMP = `{
 vec2 dx=dFdx(vM),dy=dFdy(vM);float fw=max(length(dx),length(dy));float soft=clamp(uT.w*1.5/max(fw,1e-6),0.,1.);
 float h0=high(vM,dx,dy,soft);vec2 dH=vec2(high(vM+dx,dx,dy,soft),high(vM+dy,dx,dy,soft))-h0;
 vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition),r1=cross(sy,normal),r2=cross(normal,sx);float det=dot(sx,r1)*faceDirection;
 vec3 g=sign(det)*(dH.x*r1+dH.y*r2);normal=normalize(abs(det)*normal-g);
}`;

// How bright the lobby's lamps are, seen directly. The light maps are made with the same numbers (tools/light).
export const LAMPS = { led: [5, 3.9, 2.75], spot: [26, 20.5, 14.5], glow: [9, 6.1, 3.5], pin: [15, 11, 7], flame: [9, 5.2, 1.7], under: [4, 2.8, 1.65] };

export function makeMaterials(renderer, plan, walls, small, signs = null) {
  const tex = drawTextures(renderer, small), shade = shadeMap(plan, walls), C = c => new THREE.Color(c);
  const make = (t, a, b, c, o) => {
    const m = new THREE.MeshStandardMaterial({ roughness: .5, metalness: o.metal ?? 0, envMapIntensity: o.env ?? 1, side: o.side ?? THREE.FrontSide });
    const u = { uOn: glow.on, tS: { value: tex[t] }, tO: { value: shade.t }, uO: { value: shade.rect }, cA: { value: C(a) }, cB: { value: C(b) }, cC: { value: C(c) }, cG: { value: C(o.gapColour ?? '#000') }, uF: { value: new THREE.Vector3(...(o.from ?? [0, 0, 0])) },
      uP: { value: new THREE.Vector4(...o.size, o.bump, o.vary ?? 0) }, uT: { value: new THREE.Vector4(...(o.tile ?? [1, 1, 0, 1])) }, uR: { value: new THREE.Vector4(o.rough, o.roughTone ?? 0, o.roughSecond ?? 0, o.second ?? 1) } };
    m.defines = { ...m.defines, LAY: o.lay ?? 0 }; if (o.shell) m.defines.SHELL = 1;
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, u);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform vec3 uF;varying vec2 vM;varying vec3 vW;varying vec3 vG;').replace('#include <project_vertex>', '#include <project_vertex>\nvM=uv-uF.xy;if(uF.z>.5)vM=vM.yx;vW=(modelMatrix*vec4(transformed,1.)).xyz;vG=mat3(modelMatrix)*normal;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + HEAD).replace('#include <map_fragment>', BODY).replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(sRough,.04,1.);').replace('#include <normal_fragment_maps>', BUMP);
    };
    m.customProgramCacheKey = () => 'home'; m.userData.mean = C(a).lerp(C(b), .5).lerp(C(c), (o.second ?? 1) * .18).toArray(); return m;
  };
  const STONE = ['#e2dacd', '#cdc3b4', '#8d7557'], stone = { size: [3.6, 1.8], bump: .00005, rough: .17, roughTone: .07, second: .66 };
  const plain = (c, rough, metal = 0, more = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: rough, metalness: metal, ...more });
  const all = {
    // Shell. Stone slabs start from the corner of their own area and run lengthwise. tile = [length, width, joint, edge bevel] in metres
    marble: make('marble', ...STONE, { ...stone }), threshold: make('marble', ...STONE, { ...stone, shell: 1 }),
    ...Object.fromEntries(plan.flooring.areas.map(f => { const [dx, dz] = f.slab, turn = dz > dx; return ['stone ' + f.id, make('marble', ...STONE, { ...stone, shell: 1, lay: 1, from: [f.area[0], f.area[1], turn ? 1 : 0], tile: [Math.max(dx, dz), Math.min(dx, dz), plan.flooring.joint, .001], gapColour: '#8f8270', vary: .075 })]; })),
    bath: make('stone', '#969897', '#7d7f7f', '#aeb0ae', { size: [.7, .7], bump: .0011, lay: 1, tile: [.6, .3, .003, .0015], gapColour: '#6d6f6f', vary: .1, rough: .72, roughTone: .15, second: .3, shell: 1, side: THREE.DoubleSide }),
    teak: make('wood', '#b4977a', '#8f7257', '#5e4633', { size: [2.4, .6], bump: .0006, lay: 2, tile: [1.8, .12, .005, .003], gapColour: '#1d140d', vary: .22, rough: .62, roughTone: .1, second: .6, shell: 1 }),
    paint: make('stone', '#ebe7e0', '#e9e4dc', '#e7e2da', { size: [.33, .33], bump: .00022, vary: .02, rough: .88, second: .2, shell: 1, side: THREE.DoubleSide }),
    soil: make('stone', '#4b3c2e', '#33281e', '#6b5946', { size: [.3, .3], bump: .02, vary: .2, rough: .95, second: .5, shell: 1 }),
    // Fittings and furniture
    walnut: make('wood', '#8b6b54', '#634939', '#3f2d22', { size: [2.4, .6], bump: .00016, vary: .12, rough: .46, roughTone: .08, roughSecond: .15, second: .55 }),
    granite: make('stone', '#17181a', '#2b2c2e', '#aaa69f', { size: [.5, .5], bump: .00002, vary: .12, rough: .16, roughTone: .06, second: .8 }),
    cabinet: make('stone', '#ece6da', '#e9e2d5', '#e9e2d5', { size: [.5, .5], bump: .00003, vary: .015, rough: .36, second: 0 }),
    linen: make('weave', '#ddd3c4', '#cbbfad', '#ab9f8d', { size: [.17, .17], bump: .00045, vary: .07, rough: .93, second: .5, env: .6 }),
    cotton: make('weave', '#f6f3ed', '#ece7de', '#dad3c8', { size: [.075, .075], bump: .00015, vary: .03, rough: .9, second: .4, env: .6 }),
    wool: make('weave', '#d2c8b9', '#b3a796', '#8d8272', { size: [.95, .95], bump: .0035, vary: .1, rough: 1, second: .65, env: .4 }),
    olive: make('weave', '#807e58', '#64623e', '#4b492d', { size: [.32, .32], bump: .001, vary: .08, rough: .95, second: .6, env: .5 }),
    steel: make('wood', '#c6c7c7', '#bcbdbd', '#b5b6b6', { size: [1.1, .016], bump: .000004, metal: 1, rough: .28, roughTone: .16, second: .3, env: 1.15 }),
    black: make('stone', '#1c1c1c', '#242424', '#1c1c1c', { size: [.12, .12], bump: .00006, rough: .62, second: 0, env: .7 }),
    ceramic: plain('#f3f0e9', .13), screen: plain('#0b0c0d', .1), mirror: plain('#dfe2e2', .03, 1),
    glass: plain('#e9f2f1', .03, 0, { transparent: true, opacity: .13, depthWrite: false, envMapIntensity: 1.3 }),
  };
  all.leaf = {}; plan.doors.forEach((d, i) => { all.leaf[d.id] = {}; }); // doors get their own copy, because each stands at its own angle
  const twin = { walnut: () => make('wood', '#8b6b54', '#634939', '#3f2d22', { size: [2.4, .6], bump: .00016, vary: .12, rough: .46, roughTone: .08, roughSecond: .15, second: .55 }), steel: () => make('wood', '#c6c7c7', '#bcbdbd', '#b5b6b6', { size: [1.1, .016], bump: .000004, metal: 1, rough: .28, roughTone: .16, second: .3, env: 1.15 }), black: () => make('stone', '#1c1c1c', '#242424', '#1c1c1c', { size: [.12, .12], bump: .00006, rough: .62, second: 0, env: .7 }) };
  for (const d of plan.doors) for (const k in twin) all.leaf[d.id][k] = lit(twin[k](), 'leaf');
  // The lobby: the same stone, wood and paint, lit from its own map. Brass and the lamps are found only here.
  const A = plan.lobby, wood = ['wood', '#8b6b54', '#634939', '#3f2d22', { size: [2.4, .6], bump: .00016, vary: .12, rough: .46, roughTone: .08, roughSecond: .15, second: .55 }], lamp = (r, g, b) => new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b) });
  const slabs = (id, from, along, across, more) => make('marble', ...STONE, { ...stone, lay: 1, from, tile: [along, across, .003, .001], gapColour: '#8f8270', vary: .075, ...more });
  const indoor = {
    ...Object.fromEntries(A.floors.map(f => { const [dx, dz] = f.slab, turn = dz > dx; return ['lobby ' + f.id, slabs(f.id, [f.area[0], f.area[1], turn ? 1 : 0], Math.max(dx, dz), Math.min(dx, dz))]; })),
    ...Object.fromEntries(A.cladding.map(c => ['clad ' + c.id, make('marble', '#d9cdbb', '#b9aa95', '#7d6348', { ...stone, lay: 1, from: [...c.from, 1], tile: [...c.tile, .004, .0015], gapColour: '#4a3f33', vary: .1, rough: .24, second: .9 })])),
    tread: make('marble', ...STONE, { ...stone, rough: .3 }), walnut: make(...wood),
    paint: make('stone', '#ebe7e0', '#e9e4dc', '#e7e2da', { size: [.33, .33], bump: .00022, vary: .02, rough: .88, second: .2, side: THREE.DoubleSide }),
    steel: make('wood', '#b9b2a8', '#aaa297', '#a0988d', { size: [1.1, .016], bump: .000004, metal: 1, rough: .34, roughTone: .16, second: .3, env: 1.15 }),
    black: make('stone', '#1c1b1a', '#252322', '#1c1b1a', { size: [.12, .12], bump: .00006, rough: .5, second: 0, env: .8 }),
    brass: make('wood', '#c9a468', '#b8925a', '#a8834d', { size: [1.1, .016], bump: .000004, metal: 1, rough: .32, roughTone: .14, second: .3 }),
    olive: make('weave', '#807e58', '#64623e', '#4b492d', { size: [.32, .32], bump: .001, vary: .08, rough: .95, second: .6, env: .5 }),
    pot: make('stone', '#4a4641', '#3c3935', '#5d5852', { size: [.3, .3], bump: .0003, vary: .1, rough: .8, second: .4, env: .6 }),
    sign: new THREE.MeshStandardMaterial({ map: signs, roughness: .45 }),
  };
  for (const [k, m] of Object.entries(indoor)) lit(m, k.startsWith('lobby ') ? 'floor' : '', true);
  all.lobby = { ...indoor, glass: all.glass, led: lamp(...LAMPS.led), spot: lamp(...LAMPS.spot) };
  const puja = { walnut: make(...wood), flute: make(...wood), ivory: make('stone', '#f0e8da', '#ece3d4', '#e8decd', { size: [.33, .33], bump: .00015, vary: .02, rough: .85, second: .2, side: THREE.DoubleSide }), screen: plain('#0b0c0d', .1), ceramic: plain('#f3f0e9', .13), olive: make('weave', '#807e58', '#64623e', '#4b492d', { size: [.32, .32], bump: .001, vary: .08, rough: .95, second: .6, env: .5 }), tread: make('marble', ...STONE, { ...stone, rough: .2 }), brass: make('wood', '#d3aa62', '#c2964f', '#b08845', { size: [1.1, .016], bump: .000004, metal: 1, rough: .24, roughTone: .12, second: .3, env: 1.2 }), black: make('stone', '#1c1b1a', '#252322', '#1c1b1a', { size: [.12, .12], bump: .00006, rough: .5, second: 0, env: .8 }),
    marigold: make('weave', '#e8860f', '#d9640a', '#a83f06', { size: [.05, .05], bump: .002, vary: .25, rough: .95, second: .8, env: .3 }), leaf: make('weave', '#4f6b2c', '#3f5a24', '#33491c', { size: [.2, .2], bump: .0003, vary: .2, rough: .6, second: .4, env: .5 }), coconut: make('weave', '#7a573a', '#5f4029', '#3f2a1a', { size: [.06, .06], bump: .002, vary: .1, rough: .95, second: .7, env: .3 }) };
  for (const m of Object.values(puja)) lit(m, '', 'mandir'); all.mandir = { ...puja, led: lamp(...LAMPS.glow), spot: lamp(...LAMPS.pin), flame: lamp(...LAMPS.flame), under: lamp(...LAMPS.under) };
  for (const [k, m] of Object.entries(all)) if (m.isMaterial && k !== 'glass') lit(m, /^stone |^threshold$|^bath$/.test(k) ? 'floor' : '');
  return all;
}

// Leaves: standard shading, plus a little sunlight coming through the leaf.
export function leafMaterial(indoor = 0) { // indoor: how much of the open-air light reaches the plant; 0 = it stands outside
  const dim = (indoor || 1).toFixed(3);
  const m = new THREE.MeshStandardMaterial({ roughness: .5, vertexColors: true, side: THREE.DoubleSide, envMapIntensity: .55 });
  m.onBeforeCompile = s => { s.uniforms.uOn = glow.on;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vHi;').replace('#include <project_vertex>', '#include <project_vertex>\nvHi=(modelMatrix*instanceMatrix*vec4(transformed,1.)).y;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vHi;uniform float uOn;').replace('#include <emissivemap_fragment>', `totalEmissiveRadiance+=diffuseColor.rgb*mix(vec3(.34,.4,.16),vec3(.42,.5,.14)*${dim}*smoothstep(-.1,.55,vHi),uOn);`)
      .replace('#include <lights_fragment_maps>', (indoor ? 'reflectedLight.directDiffuse*=1.-uOn;reflectedLight.directSpecular*=1.-uOn;' : '') + 'vec3 nw=inverseTransformDirection(geometryNormal,viewMatrix);irradiance+=uOn*PI*' + dim + '*mix(vec3(.12,.12,.08),vec3(.3,.36,.42),nw.y*.5+.5)*(.3+.7*smoothstep(0.,.6,vHi));iblIrradiance+=getIBLIrradiance(geometryNormal)*(1.-uOn);vec3 around=getIBLRadiance(geometryViewDir,geometryNormal,material.roughness);if(uOn>.5)around/=max(1.-4.*max(around.r,max(around.g,around.b)),.006);radiance+=around;'); };
  m.customProgramCacheKey = () => 'plant' + dim;
  return m;
}

// Outdoors. Sky, haze and sunlight share one set of rules, so the far city melts into the sky.
// SUNLIGHT is what a white surface facing the sun gives back. The live sun and the baked light use the same number.
export const SUNLIGHT = [1.95, 1.8, 1.56];
const AIR = `
precision highp float; const vec3 SUN=vec3(-.424,.8,-.424),SUNLIGHT=vec3(${SUNLIGHT.map(v => v.toFixed(3))});
vec3 S(float r,float g,float b){return pow(vec3(r,g,b)/255.,vec3(2.2));}
float h1(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float a=.5,r=0.;for(int i=0;i<5;i++){r+=a*vn(p);p=p*2.03+7.1;a*=.5;}return r;}
vec3 air(vec3 d){float y=max(d.y,0.);vec3 c=mix(S(226.,229.,224.),S(176.,205.,224.),smoothstep(0.,.3,y));c=mix(c,S(118.,166.,205.),smoothstep(.2,.95,y));
 return c+S(255.,226.,180.)*.16*pow(max(dot(d,SUN),0.),6.);}
vec3 haze(vec3 c,vec3 w){vec3 v=w-cameraPosition;float d=length(v);float k=max(1.-exp(-pow(d/430.,1.35)),smoothstep(480.,740.,d));return mix(c,air(normalize(vec3(v.x,0.,v.z))),k);}
`;
// The ground, in the city's own directions. uB = block across, block down, street width.
const GROUND = `
uniform vec3 uB;
vec3 ground(vec2 p,float fw){vec2 P=uB.xy+uB.z,q=p+P*.5,id=floor(q/P),f=q-id*P-P*.5,e=abs(f)-uB.xy*.5;float road=max(e.x,e.y),aa=max(fw,.04);
 float n=fb(p*.13),m=vn(p*1.7);
 vec3 earth=mix(S(190.,176.,152.),S(164.,150.,128.),n);earth=mix(earth,S(118.,128.,82.),smoothstep(.5,.62,fb(p*.06+3.))*.85);
 vec3 lawn=mix(S(86.,104.,56.),S(112.,122.,72.),n*.7+m*.3);float path=1.-smoothstep(1.1,1.1+aa,abs(length(f*vec2(.8,1.15))-19.));vec2 pv=abs(fract(f/1.2)-.5);vec3 paved=mix(S(176.,166.,150.),S(160.,151.,137.),n)*(1.-.18*smoothstep(.47-aa,.5,max(pv.x,pv.y))*clamp(.12/aa,0.,1.));lawn=mix(paved,lawn,smoothstep(-aa,aa,length(f*vec2(.8,1.15))-18.5));lawn=mix(lawn,S(202.,190.,168.),path);
 vec3 c=mix(earth,lawn,step(length(id),.1));
 vec3 walk=S(196.,188.,174.),tar=mix(S(104.,103.,102.),S(122.,120.,117.),n);
 c=mix(c,walk,smoothstep(-aa,aa,road+1.6));c=mix(c,tar,smoothstep(-aa,aa,road-.1));
 vec2 mid=abs(abs(f)-P*.5);float along=mid.x<mid.y?f.y:f.x;float dash=(1.-smoothstep(.08,.08+aa,min(mid.x,mid.y)))*step(.5,fract(along/6.))*step(3.,road+max(0.,3.-min(mid.x,mid.y)));
 return mix(c,S(226.,222.,210.),dash*.7*clamp(.2/aa,0.,1.));}
`;
const END = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}';

export function outdoors(plan) {
  const uB = { value: new THREE.Vector3(...plan.city.block) }, make = (vs, fs, o = {}) => new THREE.ShaderMaterial({ uniforms: { uB }, vertexShader: AIR + vs, fragmentShader: AIR + fs + END, ...o });
  const behind = { depthWrite: false, depthTest: false };
  return {
    sky: make('varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);}', `varying vec3 vD;void main(){vec3 d=normalize(vD),c=air(d);
      vec2 p=d.xz/(max(d.y,0.)+.16);float w=fb(p*vec2(.8,1.5)+fb(p*1.3)*.9);c=mix(c,S(246.,244.,238.),smoothstep(.5,.86,w)*.6*smoothstep(.02,.25,d.y));gl_FragColor=vec4(c,1.);`, { side: THREE.BackSide, ...behind }),
    ground: make('varying vec2 vP;varying vec3 vW;void main(){vP=position.xz;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}', GROUND + `varying vec2 vP;varying vec3 vW;void main(){vec2 f=fwidth(vP);gl_FragColor=vec4(haze(ground(vP,max(f.x,f.y))*(vec3(.5,.54,.6)+SUNLIGHT*SUN.y),vW),1.);`, behind),
    // The same boxes and crowns pressed flat along the sun's direction: their shadows on the ground
    shadow: make('varying vec2 vP;varying vec3 vW;void main(){vec4 w=modelMatrix*instanceMatrix*vec4(position,1.);float h=w.y-modelMatrix[3].y;w.xyz-=SUN*h/SUN.y;vW=w.xyz;vP=(inverse(modelMatrix)*w).xz;gl_Position=projectionMatrix*viewMatrix*w;}',
      GROUND + `varying vec2 vP;varying vec3 vW;void main(){vec2 f=fwidth(vP);gl_FragColor=vec4(haze(ground(vP,max(f.x,f.y))*vec3(.42,.46,.52),vW),1.);`, { ...behind, side: THREE.DoubleSide }),
    // aSize = metres across, up, deep; aLook = seed, kind (1 = building front, 0 = plain); aTint = paint
    block: make(`attribute vec3 aSize,aTint;attribute vec2 aLook;varying vec3 vP,vN,vW;flat varying vec3 vL,vS,vT;flat varying vec2 vK;
      void main(){vP=(position+vec3(.5,0.,.5))*aSize;vL=normal;vS=aSize;vT=aTint;vK=aLook;vN=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*(normal/aSize));vec4 w=modelMatrix*instanceMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
      `varying vec3 vP,vN,vW;flat varying vec3 vL,vS,vT;flat varying vec2 vK;const float FH=${plan.city.storey.toFixed(2)};
      float cov(float a,float b,float x,float w){w=max(w,.015);return clamp((min(b,x+w*.5)-max(a,x-w*.5))/w,0.,1.);}
      void main(){vec3 c=vT;float sun=max(dot(vN,SUN),0.),fw=length(fwidth(vP))*.75;
       if(vL.y>.5){c=mix(c,S(228.,224.,214.),.7)*(.8+.2*vn(vP.xz*.6+vK.x*50.));}
       else{ bool ax=abs(vL.x)>.5;float u=ax?vP.z:vP.x,L=ax?vS.z:vS.x,face=ax?(vL.x>0.?1.:2.):(vL.z>0.?3.:4.);
        c*=.93+.1*vn(vec2(u*.9+face*31.,vP.y*.13)+vK.x*70.);
        if(vK.y>.5){ float n=max(2.,floor(L/3.4+.5)),bw=L/n,i=floor(u/bw),x=u-i*bw,fl=floor(vP.y/FH),y=vP.y-fl*FH;
         float r=h1(vec2(i+face*17.+vK.x*91.,fl)),col=h1(vec2(i+face*5.,vK.x*133.)),top=step(vS.y-1.05,vP.y);
         float w0=col>.72?.55:.85,w1=bw-w0,s=col>.72?.12:.95,t=2.3,blank=step(.9,h1(vec2(i*3.+face,vK.x*57.)));
         float win=cov(w0,w1,x,fw)*cov(s,t,y,fw)*(1.-blank)*(1.-top);
         float bar=cov(bw*.5-.04,bw*.5+.04,x,fw)*win;
         vec3 g=mix(S(58.,70.,78.),S(120.,138.,148.),r*.7+.3*smoothstep(s,t,y));g=mix(g,S(196.,184.,164.),step(.74,r)*.65);
         float stripe=step(.62,h1(vec2(vK.x*19.,3.)))*step(.72,col);c=mix(c,c*vec3(.72,.66,.6),stripe*(1.-top)*.8);
         c=mix(c,g,win);c=mix(c,vT*.8,bar*.8);
         c*=1.-.45*cov(t-.3,t,y,fw)*win;                                       // shade under the sunshade
         c=mix(c,vT*1.08,cov(t,t+.12,y,fw)*cov(w0-.15,w1+.15,x,fw)*(1.-blank)*(1.-top)); // the sunshade
         c*=1.-.2*cov(0.,.1,y,fw)*step(.5,fl);
         float ac=step(.7,h1(vec2(r*77.,2.)))*cov(w1-.75,w1,x,fw)*cov(.3,.82,y,fw)*(1.-top)*step(.5,fl);c=mix(c,S(222.,222.,218.),ac*.85);
         if(fl<.5)c=mix(c,S(92.,86.,80.),cov(.4,bw-.4,x,fw)*cov(.05,2.5,y,fw)*.8); }
        c*=.74+.26*smoothstep(0.,9.,vW.y-(cameraPosition.y-18.)); }
       c*=mix(vec3(.44,.45,.46),vec3(.52,.56,.62),step(.5,vL.y))+SUNLIGHT*sun;
       gl_FragColor=vec4(haze(c,vW),1.);`),
    // Crowns far off are lumpy balls; crowns near by are thousands of leaves
    crown: make(`attribute vec3 aTint;varying vec3 vN,vW,vT,vO;varying float vH;void main(){vec3 o=instanceMatrix[3].xyz,p=position;float k=.8+.45*vn(p.xy*2.2+o.xz)+.2*vn(p.zy*4.1+o.zx)-.1;p*=k;vO=p*4.+o;vH=position.y;vT=aTint;
      vN=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*position);vec4 w=modelMatrix*instanceMatrix*vec4(p,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
      `varying vec3 vN,vW,vT,vO;varying float vH;void main(){float n=vn(vO.xz*2.6+vO.y*1.7)*.45+vn(vO.xy*6.7+vO.z*3.)*.35+vn(vO.zx*15.+vO.y*9.)*.2;n=smoothstep(.22,.78,n);vec3 c=vT*(.28+1.05*n);c*=vec3(.2,.23,.24)+.3*smoothstep(-.8,.8,vH)+SUNLIGHT*.75*max(dot(normalize(vN),SUN)+.1,0.);gl_FragColor=vec4(haze(c,vW),1.);`),
    tuft: make(`attribute vec3 aTint,aOut;varying vec3 vW,vC;void main(){vec4 w=modelMatrix*instanceMatrix*vec4(position,1.);vW=w.xyz;vec3 n=normalize(mat3(modelMatrix)*aOut);
      vec3 l=vec3(.2,.23,.24)+.3*smoothstep(-.6,.9,n.y)+SUNLIGHT*.7*max(dot(n,SUN)*.8+.15,0.);vC=aTint*l*(.75+.5*uv.x);gl_Position=projectionMatrix*viewMatrix*w;}`, `varying vec3 vW,vC;void main(){gl_FragColor=vec4(haze(vC*(gl_FrontFacing?1.:.82),vW),1.);`, { side: THREE.DoubleSide }),
  };
}

// A simple bright room for shiny things to reflect: light from the window side, a pale ceiling, a warm floor.
export function reflections(renderer) {
  const s = new THREE.Scene(), add = (c, k, w, h, d, x, y, z, side = THREE.FrontSide) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side })); m.position.set(x, y, z); s.add(m); };
  add('#efece6', .78, 10, 5, 10, 0, 1, 0, THREE.BackSide); add('#e4dccf', .6, 10, .1, 10, 0, -1.45, 0); add('#ffffff', 1.05, 9, .1, 9, 0, 3.4, 0);
  add('#eaf3ff', 4.5, 5, 2.2, .1, 0, 1.2, -4.9); add('#fff6ea', 1.6, .1, 1.6, 1.6, -4.9, 1.2, 1); add('#7a614e', .5, .1, 2.6, 2, 4.9, .4, 1);
  const g = new THREE.PMREMGenerator(renderer), t = g.fromScene(s, .03).texture; g.dispose(); return t;
}
