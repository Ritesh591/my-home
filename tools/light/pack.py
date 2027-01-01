# Step 3: cleans the light and writes it as pictures the page can read.
# usage: python3 pack.py <work folder> <project folder>      (needs numpy, pillow)
# The original light-*.png are read from <work folder>/before, so running this twice does no harm.
import json, os, shutil, sys
import numpy as np
from PIL import Image
def shift(a, dy, dx):
    return np.roll(np.pad(a, [(4, 4), (4, 4), (0, 0)]), (dy, dx), (0, 1))[4:-4, 4:-4]
def clean(a):  # a: h, w, 4 (light times 1, weight). Fill dots that start inside something, then smooth noise but keep shadow edges
    c, w = a[..., :3].copy(), a[..., 3:].copy()
    for _ in range(40):
        bad = w[..., 0] < .5
        if not bad.any() or bad.all(): break
        s = n = 0
        for d in ((0, 1), (0, -1), (1, 0), (-1, 0)): g = (shift(w, *d) >= .5); s = s + shift(c, *d) * g; n = n + g
        ok = bad & (n[..., 0] > 0); c[ok] = (s / np.maximum(n, 1))[ok]; w[ok] = 1
    for _ in range(2):  # single bright or dark dots take the middle value of their neighbours
        n = np.sort(np.stack([np.roll(np.pad(c, ((1, 1), (1, 1), (0, 0)), 'edge'), (y, x), (0, 1))[1:-1, 1:-1] for y in (-1, 0, 1) for x in (-1, 0, 1)]), 0)
        odd = (c.mean(-1) > n[6].mean(-1) * 1.25) | (c.mean(-1) < n[2].mean(-1) * .8); c[odd] = n[4][odd]
    w = (w > 0).astype(np.float32); l = np.log2(np.maximum(c, 1e-5))
    for step in (1, 2, 4, 3, 2, 1):
        s, n = l * 2, np.full(l.shape[:2] + (1,), 2.) 
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                if not (dy or dx): continue
                q = shift(l, dy * step, dx * step); g = shift(w, dy * step, dx * step) * np.exp(-((q - l).mean(-1, keepdims=True) / .3) ** 2) * (1 if dy * dx == 0 else .7); s += q * g; n += g
        l = s / n
    c = 2 ** l; s, n = c * 4, np.full(c.shape[:2] + (1,), 4.)  # and a last soft pass, so light close to a lamp has no ragged rim
    for dy in (-1, 0, 1):
        for dx in (-1, 0, 1):
            if dy or dx: g = shift(w, dy, dx) * (2 if dy * dx == 0 else 1) * np.exp(-((shift(l, dy, dx) - l).mean(-1, keepdims=True) / 1.7) ** 2); s += shift(c, dy, dx) * g; n += g
    return s / n
def level(c):
    y = np.maximum(c @ np.array([.2126, .7152, .0722]), 2 ** -15.9); v = np.clip(np.round((np.log2(y) + 16) * 256), 1, 65535).astype(int); k = np.sqrt(c / np.maximum(c.max(-1, keepdims=True), 1e-9))
    return np.stack([v >> 8, v & 255, v * 0], -1).astype(np.uint8), np.round(k * 255).astype(np.uint8)
if __name__ == '__main__':
    W, P = sys.argv[1], sys.argv[2]; ch = np.fromfile(W + '/charts.bin', np.float32).reshape(-1, 15)
    os.makedirs(W + '/before', exist_ok=True)
    for f in ('light-level.png', 'light-colour.png'):
        if not os.path.exists(f'{W}/before/{f}'): shutil.copy(f'{P}/{f}', f'{W}/before/{f}')
    meta = json.load(open(W + '/lobby.json')); S = meta['size']
    for pic, name, size in ((0, 'lobby', S), (1, 'home', 2048)):
        raw = np.fromfile(f'{W}/{name}.raw', np.float32).reshape(size, size, 4)
        if pic: A, B = (np.asarray(Image.open(f'{W}/before/light-{k}.png').convert('RGB'))[::-1].copy() for k in ('level', 'colour'))
        else: A = np.zeros((S, S, 3), np.uint8); B = A.copy()
        for c in ch[ch[:, 0] == pic]:
            x, y, w, h = c[1:5].astype(int); part = raw[y:y+h, x:x+w]; made = part[..., 3] > 0
            if not made.any(): continue
            if pic:  # two dots further, under the walls, where the old light must not shine through
                part = part.copy()
                for _ in range(2):
                    for d in ((0, 1), (0, -1), (1, 0), (-1, 0)): q = shift(part, *d); new = (part[..., 3] == 0) & (q[..., 3] > 0); part[new] = q[new]
                made = part[..., 3] > 0
            a, b = level(clean(part)); A[y:y+h, x:x+w][made] = a[made]; B[y:y+h, x:x+w][made] = b[made]
            if not pic:  # a rim of one dot, so neighbours never bleed in
                for M, m in ((A, a), (B, b)): M[y-1:y+h+1, x-1:x+w+1] = np.pad(m, ((1, 1), (1, 1), (0, 0)), 'edge')
        for M, k in ((A, 'level'), (B, 'colour')): Image.fromarray(M[::-1]).save(f"{P}/{'light' if pic else 'lobby'}-{k}.png", optimize=True)
    size = lambda k: sum(os.path.getsize(f'{P}/{k}-{q}.png') for q in ('level', 'colour'))
    meta['bytes'] = size('lobby'); json.dump(meta, open(P + '/lobby-places.json', 'w'), separators=(',', ':'))
    t = json.load(open(P + '/light-places.json')); t['bytes'] = size('light'); json.dump(t, open(P + '/light-places.json', 'w'), separators=(',', ':')); print('lobby', size('lobby'), 'home', size('light'))
