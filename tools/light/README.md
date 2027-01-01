# Making the light again

The daylight and lamp light are worked out beforehand and stored in pictures. This folder does that for the **lobby, the stair and the private foyer**.
Run it after changing anything under `lobby` in `plan.js`, `lobby.js`, or the lamps in `materials.js`.

```
npm install three@0.170.0
mkdir work
node tools/light/export.mjs work
g++ -O3 -march=native -ffast-math -fno-finite-math-only -pthread tools/light/bake.cpp -o work/bake
work/bake work 256 1152        # rays per dot, then the size printed by export.mjs (about 11 minutes on 2 cores)
python3 tools/light/pack.py work .
```

It does not make the light inside the flat (`light-*.png`, apart from the private foyer and the TV wall). Those pictures fit the present walls and
furniture, so moving either in the flat needs that light made again too.

## The TV wall unit with the mandir

Its light is in `mandir-*.png`. After changing `mandir` in `plan.js` or `mandir.js`, follow the steps at the top of `around.py`
(about 6 minutes on 2 cores). `carry.mjs` keeps the light of the rest of the home when a piece of furniture is taken out of `plan.js`.
