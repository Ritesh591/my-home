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

It does not make the light inside the flat (`light-*.png`, apart from the private foyer). Those pictures fit the present walls and
furniture, so moving either in the flat needs that light made again too.
