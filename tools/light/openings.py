# The light of everything that opens, last step: puts the rounds together and writes open-*.png and open-places.json.
# usage: python3 openings.py <work folder> <a copy of the project from before the change> <project folder> [known.raw]      (needs numpy, pillow)
# Shut fronts and the outsides of the cases keep the light they had. New light is matched to it, piece of furniture by piece of furniture.
import json, os, sys
import numpy as np
from PIL import Image
from pack import clean, level
W, O, P = sys.argv[1:4]; meta = json.load(open(W + '/open.json')); S = meta['size']; spot = np.array(meta['places'], int).reshape(-1, 4); src = meta['from']; unit = meta['unit']
L, C = (np.asarray(Image.open(f'{O}/light-{k}.png').convert('RGB'))[::-1].astype(float) for k in ('level', 'colour'))
t = 2. ** ((L[..., 0] * 256. + L[..., 1]) / 256 - 16); q = (C / 255.) ** 2; old = q / np.maximum(q @ np.array([.2126, .7152, .0722]), 1e-4)[..., None] * t[..., None]
if W and len(sys.argv) > 4: old[..., :3].astype(np.float32).tofile(sys.argv[4]); sys.exit()  # first call: writes the finished light for bake.cpp
def copy(s, w, h):  # the old light under a new piece, blended between dots
    a, b, c = (np.array(v, float) for v in s['at']); x0, y0, W0, H0 = s['box']; i, j = np.meshgrid(np.arange(w) / max(w - 1, 1), np.arange(h) / max(h - 1, 1)); p = a + i[..., None] * (b - a) + j[..., None] * (c - a)
    x, y = np.clip(p[..., 0], x0, x0 + W0 - 1), np.clip(p[..., 1], y0, y0 + H0 - 1); u, v = np.floor(x).astype(int), np.floor(y).astype(int); fx, fy = (x - u)[..., None], (y - v)[..., None]; u1, v1 = np.minimum(u + 1, x0 + W0 - 1), np.minimum(v + 1, y0 + H0 - 1)
    return old[v, u] * (1 - fx) * (1 - fy) + old[v, u1] * fx * (1 - fy) + old[v1, u] * (1 - fx) * fy + old[v1, u1] * fx * fy
new = [np.fromfile(f'{W}/r{r}/lobby.raw', np.float32).reshape(S, S, 4) for r in range(meta['rounds'])]
ratio = {}
for i in json.load(open(W + '/r0/ids.json')):
    x, y, w, h = spot[i]; n = new[0][y:y+h, x:x+w]; ok = n[..., 3] > .5
    if w * h < 30 or ok.sum() < 20: continue
    ratio.setdefault(unit[i], []).append(copy(src[i], w, h)[ok] / np.maximum(n[..., :3][ok], 1e-4))
gain = {k: np.median(np.concatenate(v), 0) for k, v in ratio.items()}; mid = np.median([*gain.values()], 0); gain = {k: np.clip(v.mean() * .5 + v * .5, mid * .5, mid * 2) for k, v in gain.items()}
for k, v in sorted(gain.items()): print(f'{k:9s} gain', np.round(v, 2))
LUM = np.array([.2126, .7152, .0722]); A, B = np.zeros((S, S, 3), np.uint8), np.zeros((S, S, 3), np.uint8); seen = set(); dark = 0
def put(i, light):
    x, y, w, h = spot[i]; a, b = level(light)
    for M, m in ((A, a), (B, b)): M[y-1:y+h+1, x-1:x+w+1] = np.pad(m, ((1, 1), (1, 1), (0, 0)), 'edge')
    seen.add(i)
for i, s in enumerate(src):
    if s: put(i, copy(s, *spot[i][2:]))
for r in range(1, meta['rounds']):
    ids = json.load(open(f'{W}/r{r}/ids.json')); near = {}
    for i in ids:  # what a piece gets when every one of its dots starts inside something: the middle value of its furniture
        x, y, w, h = spot[i]; n = new[r][y:y+h, x:x+w]; ok = n[..., 3] > .5
        if ok.any(): near.setdefault(unit[i], []).append(np.median(n[ok][:, :3], 0))
    near = {k: np.median(v, 0) * .5 for k, v in near.items()}; grey = {k: float(v @ LUM) * 2 for k, v in near.items()}
    for i in ids:
        x, y, w, h = spot[i]; part = new[r][y:y+h, x:x+w].copy()
        if not (part[..., 3] > .5).any(): dark += 1; part[..., :3] = np.maximum(part[..., :3], near.get(unit[i], 0)); part[..., 3] = 1
        c = clean(part)
        if meta['deep'][i] and unit[i] in grey:  # deep in a cupboard the eye gets used to the dark: pull bright and dark closer together
            m = max(grey[unit[i]], 1e-4); y = np.maximum(c @ LUM, 1e-6)[..., None]; c = c / y * m * np.maximum((y / m) ** .6, .22)
        put(i, c * gain.get(unit[i], mid))
print('pieces', len(src), 'without light of their own', dark, 'left out', sum(1 for i in range(len(src)) if i not in seen and not any((spot[i] == spot[j]).all() for j in (i + k for k in range(-400, 400)) if j in seen)))
for m, k in ((A, 'level'), (B, 'colour')): Image.fromarray(m[::-1]).save(f'{P}/open-{k}.png', optimize=True)
size = sum(os.path.getsize(f'{P}/open-{k}.png') for k in ('level', 'colour')); json.dump({'bytes': size, 'size': S, 'steps': 256, 'low': 16, 'sunny': meta['sunny'], 'places': meta['places']}, open(P + '/open-places.json', 'w'), separators=(',', ':')); print('bytes', size)
