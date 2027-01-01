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

## Drawers, cupboards, wardrobes and the fridge

Their light is in `open-*.png`: each door and drawer front shut and open, and everything behind it. Make it again after changing
`fronts.js`, `open.js`, `goods.js`, or furniture of those kinds in `plan.js` (about 8 minutes on 2 cores).
`before` is a copy of the project whose light still fits it, for example `git worktree add --detach before <last good commit>`.

```
node tools/light/openings.mjs work before                                   # prints the picture size and the number of rounds
python3 tools/light/openings.py work before - known.raw                     # the finished light of the home, for the rays to read
for r in 0 1 2 ...; do KNOWN=known.raw work/bake work/r$r 324 <size>; done  # one run for each round
python3 tools/light/openings.py work before .
```
