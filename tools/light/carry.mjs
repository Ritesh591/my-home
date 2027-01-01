// After taking furniture out of plan.js: keeps the light of everything that stayed.
// usage: node tools/light/carry.mjs <the old plan.js, saved elsewhere as .mjs>
import fs from 'fs';
import { pathToFileURL } from 'url';
import plan from '../../plan.js';
import { buildHome } from '../../build.js';
import { cut, baked, leafMeshes } from '../../light.js';
const old = (await import(pathToFileURL(process.argv[2]))).default, file = new URL('../../light-places.json', import.meta.url), table = JSON.parse(fs.readFileSync(file));
const list = p => { const { home, parts } = buildHome(p, {}); home.updateMatrixWorld(true); const out = [], add = (m, c, g) => c.charts.forEach(h => out.push([g, m.name, m.userData.mat, h.ax, h.sg, ...h.lo.map(v => v.toFixed(4)), ...h.hi.map(v => v.toFixed(4))].join())); for (const [m, g] of baked(parts)) add(m, cut(m.geometry, g === 'shell'), g); for (const pose of ['shut', 'open']) for (const [m, i] of leafMeshes(parts)) add(m, cut(m.geometry, false), pose + i); return out; };
const a = list(old), b = list(plan); if (a.length * 4 !== table.places.length) throw new Error('the old plan does not match light-places.json');
const at = new Map(); a.forEach((k, i) => at.has(k) ? at.get(k).push(i) : at.set(k, [i])); const places = [], lost = []; b.forEach(k => { const i = at.get(k)?.shift(); if (i === undefined) lost.push(k); else places.push(...table.places.slice(i * 4, i * 4 + 4)); });
if (lost.length) throw new Error(lost.length + ' pieces are new or have moved, for example ' + lost[0]);
fs.writeFileSync(file, JSON.stringify({ ...table, places })); console.log('pieces kept', b.length, 'dropped', a.length - b.length);
