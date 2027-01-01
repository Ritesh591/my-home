# The light of the TV wall unit, and what it changes on the wall and floor around it.
#   node export.mjs A mandir ; BEFORE=old-plan.mjs node export.mjs B without        (A, B: two empty work folders)
#   REGION=7.9,4.2,11.5,5.60 bake A 256 512 ; REGION=(the same) bake B 256 512 home  (512 is the size printed by export.mjs)
#   python3 around.py A B <folder with the earlier light as base-level.png and base-colour.png> <project folder>
# New light = the new calculation x how the finished home compares with the same calculation before the change.
import json, os, sys
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
from pack import clean, level
A, B, O, P = sys.argv[1:5]; ch = np.fromfile(A + '/charts.bin', np.float32).reshape(-1, 15); V = np.fromfile(A + '/verts.bin', np.float32).reshape(-1, 8); meta = json.load(open(A + '/lobby.json')); S = meta['size']
new, old = (np.fromfile(d + '/home.raw', np.float32).reshape(2048, 2048, 4) for d in (A, B)); L, C = (np.asarray(Image.open(f'{O}/base-{k}.png').convert('RGB'))[::-1].copy() for k in ('level', 'colour'))
def read(l, k): t = 2. ** ((l[..., 0] * 256. + l[..., 1]) / 256 - 16); q = (k / 255.) ** 2; return q / np.maximum(q @ np.array([.2126, .7152, .0722]), 1e-4)[..., None] * t[..., None]
def spread(v, m, s):  # a wide average of v where m holds, carried into the places where it does not
    w = gaussian_filter(m.astype(float), s, mode='nearest')[..., None]; r = np.stack([gaussian_filter(v[..., i] * m, s, mode='nearest') for i in range(3)], -1); mid = np.median(v[m], 0); return (r + mid * 1e-3) / (w + 1e-3)
gains = []
for c in ch[ch[:, 0] == 1]:
    x, y, w, h = c[1:5].astype(int); ax, sg = c[5], c[6]; u0, u1, v0, v1 = c[9:13]; p = V[int(c[13]) * 3, 2:5]; n, o = new[y:y+h, x:x+w], old[y:y+h, x:x+w]; made = (n[..., 3] > 0) & (o[..., 3] > 0)
    wall = ax == 2 and sg < 0 and abs(p[2] - 5.578) < .01 and u1 - u0 > 1; floor = ax == 1 and sg > 0 and abs(p[1]) < .006 and u1 - u0 > 1 and v1 - v0 > .5
    if not (wall or floor) or not made.any() or not (u0 < 9.6 < u1 and (wall or v0 < 4.8 < v1)) or p[1] < -.005: continue  # this wall and the drawing room's floor, nothing else
    if floor and u1 - u0 > 9: continue  # the slab under the floor
    U, Z = np.meshgrid(u0 + np.arange(w) / max(w - 1, 1) * (u1 - u0), v0 + np.arange(h) / max(h - 1, 1) * (v1 - v0)); l, k = L[y:y+h, x:x+w], C[y:y+h, x:x+w]; was, a, b = read(l, k), clean(n), clean(o)
    open_ = made & (n[..., 3] > .5) & (o[..., 3] > .5) & ~((U > 8.05) & (U < 10) & ((Z < 1.85) if wall else (Z > 5.1)))  # not where the old unit stood
    if open_.sum() < 200: continue
    g = np.exp(spread(np.log(np.maximum(was, 1e-5) / np.maximum(b, 1e-5)), open_, 25)); gains.append(np.median(g[open_], 0))
    fade = np.clip((11.3 - U) / .7, 0, 1) * (np.ones_like(U) if wall else np.clip((Z - 4.3) / .5, 0, 1) * np.clip((U - 7.95) / .1, 0, 1)); fade = (fade * fade * (3 - 2 * fade))[..., None]
    i, j = level(np.exp(np.log(np.maximum(a * g, 1e-6)) * fade + np.log(np.maximum(was, 1e-6)) * (1 - fade))); l[made] = i[made]; k[made] = j[made]; print('wall' if wall else 'floor', np.round(c[9:13], 2), 'gain', np.round(gains[-1], 2))
for m, k in ((L, 'level'), (C, 'colour')): Image.fromarray(m[::-1]).save(f'{P}/light-{k}.png', optimize=True)
gain = np.median(gains, 0); gain = gain.mean() * .5 + gain * .5; print('gain for the unit', np.round(gain, 2))
raw = np.fromfile(A + '/lobby.raw', np.float32).reshape(S, S, 4); a, b = np.zeros((S, S, 3), np.uint8), np.zeros((S, S, 3), np.uint8)
for c in ch[ch[:, 0] == 0]:
    x, y, w, h = c[1:5].astype(int); part = raw[y:y+h, x:x+w].copy()
    if not (part[..., 3] > 0).any(): continue
    part[..., :3] *= gain; i, j = level(clean(part))
    for M, m in ((a, i), (b, j)): M[y-1:y+h+1, x-1:x+w+1] = np.pad(m, ((1, 1), (1, 1), (0, 0)), 'edge')
for m, k in ((a, 'level'), (b, 'colour')): Image.fromarray(m[::-1]).save(f'{P}/mandir-{k}.png', optimize=True)
size = lambda k: sum(os.path.getsize(f'{P}/{k}-{q}.png') for q in ('level', 'colour'))
meta['bytes'] = size('mandir'); json.dump(meta, open(P + '/mandir-places.json', 'w'), separators=(',', ':')); t = json.load(open(P + '/light-places.json')); t['bytes'] = size('light'); json.dump(t, open(P + '/light-places.json', 'w'), separators=(',', ':')); print('bytes', meta['bytes'], t['bytes'])
