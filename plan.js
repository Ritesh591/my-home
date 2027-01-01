// Flat 502: the one plan file. Every view, and every later step, reads its sizes from here.
// 1 unit = 1 metre. x runs across the plan, z runs down the plan, y is up.
// Balcony side (-z) is south, kitchen side (+z) is north, Master bedroom side (-x) is east, entrance and Bedroom 1 side (+x) is west.
// Every box is [x0, z0, x1, z1]. y = 0 is the finished floor.
export default {
  name: 'Flat 502',
  floor: 5,

  // Not on the printed plan. Change them here and everything follows.
  heights: {
    ceiling: 2.9, slab: 0.15, door: 2.1, slidingDoor: 2.1,
    windowSill: 0.9, windowHead: 2.1, toiletSill: 1.5,
    fanSill: 2.2, fanHead: 2.5, railing: 1.2, washWall: 1.1, kerb: 0.45,
  },

  // printed: the size written on the plan, in metres (across, down).
  rooms: [
    { id: 'foyer', name: 'Private foyer', box: [12.305, 4.511, 14.996, 5.73], printed: [2.6924, 1.2192] },
    { id: 'entry', name: 'Entry', box: [11.034, 4.511, 12.305, 5.578], printed: [1.2700, 1.0668] },
    { id: 'drawing', name: 'Drawing room', box: [7.254, 1.067, 10.912, 5.578], printed: [3.6576, 4.5720] },
    { id: 'kitchen', name: 'Kitchen / dining', box: [4.968, 3.17, 8.016, 7.026], printed: [3.0480, 3.8354] },
    { id: 'store', name: 'Store', box: [8.138, 5.7, 9.388, 7.026], printed: [1.3716, 1.3716], note: 'the wall to the kitchen stands inside it' },
    { id: 'wash', name: 'Wash', box: [2.728, 5.553, 4.861, 7.026], printed: [2.1336, 1.4732] },
    { id: 'bed1', name: 'Bedroom 1', box: [11.034, 1.341, 14.996, 4.389], printed: [3.9624, 3.0480] },
    { id: 'toilet1', name: 'Toilet 1', box: [12.862, 0, 14.996, 1.219], printed: [2.1336, 1.2192] },
    { id: 'bed2', name: 'Kids room', box: [4.084, 0, 7.132, 3.048], printed: [3.0480, 3.0480] },
    { id: 'bed3', name: 'Master bedroom', box: [0.609, 0, 3.962, 4.09], printed: [3.3528, 4.0894] },
    { id: 'toilet2', name: 'Toilet 2', box: [3.033, 4.212, 4.861, 5.432], printed: [1.8288, 1.2192] },
    { id: 'toilet3', name: 'Toilet 3', box: [0.609, 4.212, 2.911, 5.432], printed: [2.2860, 1.2192] },
    { id: 'balcony', name: 'Balcony', box: [7.254, 0, 11.034, 1.067], printed: [3.7846, 1.0668] },
    { id: 'sidebalcony', name: 'Side balcony', box: [11.034, 0, 12.74, 1.341], printed: [1.7272, 1.3208] },
  ],

  // Outside strips: slab only, open to the sky.
  outside: [
    { name: 'Planter', box: [7.254, -0.701, 12.74, -0.122] },
    { name: 'Planter', box: [4.084, -0.701, 7.132, -0.122] },
    { name: 'Planter', box: [0.609, -0.701, 3.962, -0.122] },
    { name: 'Shaft', box: [12.862, -0.701, 14.996, -0.122] },
    { name: 'Shaft', box: [-0.122, 4.212, 0.488, 5.432] },
    { name: 'Shaft', box: [2.133, 5.553, 2.621, 7.026] },
  ],

  // Walls run straight through; openings are cut out of them. h is left out for full height.
  walls: [
    { box: [14.996, -0.701, 15.118, 5.73] },
    { box: [12.74, -0.701, 12.862, 1.341] },
    { box: [7.132, -0.701, 7.254, 3.17] },
    { box: [3.962, -0.701, 4.084, 4.212] },
    { box: [0.488, -0.701, 0.609, 5.553] },
    { box: [12.74, -0.122, 15.118, 0] },
    { box: [10.912, 1.219, 14.996, 1.341] },
    { box: [10.912, 0.975, 11.034, 4.511] },
    { box: [7.132, 0.975, 11.034, 1.067] },
    { box: [10.912, 4.389, 15.118, 4.511] },
    { box: [12.183, 4.389, 12.305, 5.7] },
    { box: [0.488, -0.122, 7.254, 0] },
    { box: [3.962, 3.048, 7.254, 3.17] },
    { box: [8.016, 5.578, 12.305, 5.7] },
    { box: [9.388, 5.578, 9.51, 7.148] },
    { box: [2.133, 7.026, 9.51, 7.148] },
    { box: [8.016, 6.42, 8.138, 7.148] },
    { box: [4.861, 4.09, 4.968, 7.148] },
    { box: [-0.122, 4.09, 4.968, 4.212] },
    { box: [2.911, 4.09, 3.033, 5.553] },
    { box: [-0.122, 5.432, 4.968, 5.553] },
    { box: [2.621, 5.432, 2.728, 7.148], h: 'washWall' },
    { box: [0.488, -0.701, 15.118, -0.61], h: 'kerb' },
    { box: [-0.122, 4.09, -0.031, 5.553], h: 'kerb' },
    { box: [2.133, 5.432, 2.225, 7.148], h: 'kerb' },
  ],

  // hinge is the corner the leaf turns on; open is the way the leaf points when it stands open.
  // side is the half that stands open on a sliding door.
  doors: [
    { id: 'D1', name: 'Main entrance', box: [12.183, 4.511, 12.305, 5.578], hinge: [12.183, 5.578], open: '-x' },
    { id: 'D2', name: 'Bedroom 1', box: [11.034, 4.389, 11.96, 4.511], hinge: [11.034, 4.389], open: '-z' },
    { id: 'D3', name: 'Toilet 1', box: [12.862, 1.219, 13.637, 1.341], hinge: [12.862, 1.219], open: '-z' },
    { id: 'D4', name: 'Kids room', box: [4.084, 3.048, 5.014, 3.17], hinge: [4.084, 3.048], open: '-z' },
    { id: 'D5', name: 'Master bedroom', box: [3.962, 3.17, 4.084, 4.09], hinge: [3.962, 4.09], open: '-x' },
    { id: 'D6', name: 'Toilet 2', box: [4.084, 4.09, 4.861, 4.212], hinge: [4.861, 4.212], open: '+z' },
    { id: 'D7', name: 'Toilet 3', box: [2.133, 4.09, 2.911, 4.212], hinge: [2.911, 4.212], open: '+z' },
    { id: 'D8', name: 'Wash', box: [4.861, 5.553, 4.968, 6.401], hinge: [4.861, 5.553], open: '-x' },
    { id: 'D9', name: 'Drawing room to balcony', box: [7.254, 0.975, 10.912, 1.067], sliding: true, side: 'left' },
    { id: 'D10', name: 'Bedroom 1 to balcony', box: [11.034, 1.219, 12.74, 1.341], sliding: true, side: 'right' },
  ],

  windows: [
    { id: 'W1', name: 'Toilet 1', box: [13.432, -0.122, 14.039, 0], sill: 'toiletSill', head: 'windowHead' },
    { id: 'W3', name: 'Kids room', box: [4.697, -0.122, 6.532, 0], sill: 'windowSill', head: 'windowHead' },
    { id: 'W4', name: 'Master bedroom', box: [1.326, -0.122, 3.179, 0], sill: 'windowSill', head: 'windowHead' },
    { id: 'W5', name: 'Toilet 3', box: [0.488, 4.807, 0.609, 5.432], sill: 'toiletSill', head: 'windowHead' },
    { id: 'V1', name: 'Fan, Toilets 2 and 3', box: [2.911, 4.968, 3.033, 5.268], sill: 'fanSill', head: 'fanHead', fan: true },
  ],

  railing: { id: 'G1', box: [7.254, -0.085, 12.74, -0.07] },

  // Open edges where the home ends: nothing to see, but nobody walks past them.
  limits: [],

  // Home temple and TV console, one piece on the drawing room's north wall. You face north before it.
  // at is the middle along the wall; height is to the top of the arch, shelf is where the idols stand; boxes are what stops a walker.
  mandir: {
    wall: 5.578, at: 8.5, width: 0.76, depth: 0.4, height: 2.14, shelf: 0.81,
    console: { at: 9.59, width: 1.42, depth: 0.38, low: 0.2, high: 0.48, tv: { width: 1.24, height: 0.715, low: 0.8 } },
    boxes: [[8.114, 5.17, 8.886, 5.578], [8.88, 5.198, 10.3, 5.578]],
  },

  // The common area of B block, measured from the block plan (flats 202 to 1402 are this flat, turned half round).
  // Lobby 27'8" x 9'4", lifts 8'0" x 8'7" and 8'7" x 7'6", stair 13'8" wide. Heights, windows and finishes are not on that plan.
  lobby: {
    rooms: [
      { id: 'lobby', name: 'Lift lobby', box: [12.305, 5.73, 20.716, 8.625], stand: [19.3, 8.2, 14.2, 6.2], mirror: [15.6, 7.2] },
      { id: 'stairs', name: 'Stairs', box: [15.132, 8.625, 19.27, 14.27], stand: [18.335, 8.95, 18.0, 13] },
    ],
    // shaft: the wall runs on above and below this floor
    walls: [
      { box: [12.1, 5.7, 12.305, 8.73] },
      { box: [15.118, 5.53, 18.0, 5.73] },
      { box: [18.0, 4.511, 18.12, 5.73] },
      { box: [18.0, 4.389, 20.865, 4.511] },
      { box: [20.716, 4.511, 20.865, 10.34] },
      { box: [19.42, 10.34, 20.865, 10.49] },
      { box: [19.27, 8.625, 19.42, 14.42], shaft: true },
      { box: [14.982, 14.27, 19.27, 14.42], shaft: true },
      { box: [14.982, 8.625, 15.132, 14.27], shaft: true },
      { box: [12.1, 9.82, 14.982, 9.97] },
      { box: [12.1, 8.73, 12.305, 9.82] },
    ],
    // Stone on the two lift walls: from is its corner, tile is one piece (up, across)
    cladding: [
      { id: 'a', box: [12.305, 5.718, 12.322, 8.73], from: [5.718, 0], tile: [2.95, 1.004] },
      { id: 'b', box: [14.991, 5.73, 18.12, 5.747], from: [14.991, 0], tile: [2.95, 1.043] },
    ],
    // Lifts: at is the middle of the opening on the wall's face, hole is what is cut out, button is how far to the side
    liftHead: 2.42,
    lifts: [
      { id: 'L1', at: [12.322, 7.17], face: '+x', width: 1.45, button: -0.9, hole: [12.0, 6.445, 12.4, 7.895] },
      { id: 'L2', at: [16.53, 5.747], face: '+z', width: 1.45, button: 0.9, hole: [15.805, 5.4, 17.255, 5.8] },
    ],
    doors: [
      { no: '501', at: [12.305, 9.275], face: '+x', width: 0.92, handle: 1, plate: { at: [12.75, 9.82], face: '-z' } },
      { no: '503', at: [20.716, 5.13], face: '-x', width: 1.0, handle: 1, plate: { at: [20.3, 4.511], face: '+z' } },
      { no: '504', at: [20.716, 9.25], face: '-x', width: 1.0, handle: -1, plate: { at: [20.716, 10.06], face: '-x' } },
    ],
    own: { at: [12.72, 4.511], face: '+z' },
    floors: [
      { id: 'hall', area: [12.305, 5.73, 20.716, 8.625], slab: [2.10275, 0.965] },
      { id: 'a501', area: [12.305, 8.625, 14.982, 9.82], slab: [1.3385, 1.195] },
      { id: 'a503', area: [18.12, 4.511, 20.716, 5.73], slab: [1.298, 1.219] },
      { id: 'a504', area: [19.42, 8.625, 20.716, 10.34], slab: [1.296, 0.8575] },
      { id: 'foot', area: [15.132, 8.625, 19.27, 9.53], slab: [2.069, 0.905] },
    ],
    strips: [[12.305, 5.721, 14.996, 5.739], [15.132, 8.616, 19.27, 8.634]],
    // The floor above, seen only from the stair landing: closes off where its own private foyer is.
    above: { walls: [[12.1, 4.389, 15.118, 4.511], [14.996, 4.511, 15.118, 5.73], [12.1, 4.511, 12.305, 5.7]], area: [12.305, 4.511, 14.996, 5.73] },
    // Two flights round a middle wall. up and down are the left and right edges of the flights.
    stair: { rise: 1.525, steps: 10, going: 0.3067, foot: 9.53, end: 14.27, up: [17.4, 19.27], down: [15.132, 16.95], middle: [16.95, 9.38, 17.4, 12.41], landing: [15.132, 12.29, 19.27, 14.27],
      windows: [[15.8, 2.5, 18.6, 4.25], [15.8, -0.55, 18.6, 1.2]] },
    raft: [13.3, 6.68, 19.7, 7.68],
    lamps: [[13.2, 5.12], [14.3, 5.12], [13.64, 9.2], [18.75, 5.12], [20.0, 5.12], [20.07, 9.05], [20.07, 9.9], [18.335, 9.05], [16.04, 9.05]],
    end: { x: 20.716, z: [5.76, 8.6], bench: [20.2, 6.55, 20.64, 7.81] },
    // room is how far the leaves may spread
    pots: [
      { at: [20.4, 6.12], r: 0.19, h: 0.46, room: [19.7, 5.6, 20.67, 6.7], plants: [['palm', 1.25], ['broad', 0.7]] },
      { at: [20.4, 8.24], r: 0.19, h: 0.46, room: [19.7, 7.6, 20.67, 8.9], plants: [['palm', 1.15], ['broad', 0.75]] },
      { at: [14.74, 4.77], r: 0.17, h: 0.42, room: [14.1, 4.52, 14.99, 5.4], plants: [['palm', 1.05], ['broad', 0.6]] },
    ],
    solid: [[20.2, 6.55, 20.716, 7.81], [20.21, 5.93, 20.716, 6.31], [20.21, 8.05, 20.716, 8.43], [14.57, 4.511, 14.996, 4.94]],
    // The way down and the flight above the landing are there to see, not to walk on.
    limits: [[15.132, 9.5, 16.95, 9.56], [15.132, 12.24, 16.95, 12.3]],
  },

  // Plants in the planters: [kind, x, height]. They grow between the kerb and the wall, and never through glass.
  // bed is the kind that fills the whole length; cover is the low green on the soil and over the kerb.
  planting: { z: -0.37, inner: -0.135, outer: -0.95, beds: [
    { box: [7.254, -0.701, 12.74, -0.122], fill: ['lily', 0.62], cover: 0.16, plants: [['fern', 12.376, 0.75], ['fern', 7.636, 0.8]] },
    { box: [4.084, -0.701, 7.132, -0.122], cover: 0.2, plants: [['palm', 6.746, 1.2], ['shrub', 6.146, 0.62], ['broad', 5.596, 0.85], ['shrub', 5.046, 0.6], ['palm', 4.496, 1.3]] },
    { box: [0.609, -0.701, 3.962, -0.122], cover: 0.2, plants: [['palm', 3.546, 1.3], ['shrub', 2.946, 0.65], ['broad', 2.396, 0.8], ['shrub', 1.796, 0.6], ['palm', 1.096, 1.25]] },
  ] },

  // What is seen from the fifth floor. A made-up neighbourhood, not a survey of the real one.
  // turn is how far its streets are turned from the home, in degrees; block is [across, down, street width].
  city: { storey: 3.2, turn: 8, block: [64, 48, 10], reach: 760, seed: 502 },

  // The home is on one level, so there are no stairs. To add a flight:
  // { box: [x0, z0, x1, z1], up: '+x', from: 0, to: 1.5, steps: 9 }
  stairs: [],

  slab: [
    [0.488, -0.701, 15.118, 5.553],
    [12.305, 5.553, 15.118, 5.73],
    [8.016, 5.553, 12.305, 5.7],
    [2.133, 5.553, 9.51, 7.148],
    [-0.122, 4.09, 0.488, 5.553],
  ],
  roof: [
    [0.488, -0.122, 15.118, 5.553],
    [12.305, 5.553, 15.118, 5.73],
    [8.016, 5.553, 12.305, 5.7],
    [2.621, 5.553, 9.51, 7.148],
  ],

  // Stone floor: 1220 x 2440 mm slabs. Each area is divided into equal slabs from its own corner,
  // so no wall ends in a thin strip. area is where it is laid, slab is one piece (across, down).
  flooring: { panel: [2.44, 1.22], joint: 0.003, areas: [
    { id: 'foyer', area: [12.305, 4.511, 14.996, 5.73], slab: [1.3455, 1.219] },
    { id: 'entry', area: [10.912, 4.511, 12.183, 5.578], slab: [1.271, 1.067] },
    { id: 'store', area: [8.138, 5.7, 9.358, 7.026], slab: [1.22, 1.326] },
    { id: 'bed1', area: [11.034, 1.341, 14.996, 4.389], slab: [1.981, 1.016] },
    { id: 'bed2', area: [4.084, 0, 7.132, 3.048], slab: [1.016, 1.524] },
    { id: 'bed3', area: [0.609, 0, 3.962, 4.09], slab: [1.1177, 2.045] },
    { id: 'living', area: [4.084, 1.067, 10.912, 7.026], slab: [1.2193, 2.2555] },
  ] },

  // Furniture, placed where the plan draws it. face is the way its front looks; turn is in degrees.
  // flat pieces (rugs, wall fittings) do not stop you walking.
  furniture: [
    { id: 'sofa3', type: 'sofa', box: [10.036, 1.99, 10.836, 4.09], face: '-x', seats: 3 },
    { id: 'sofa2', type: 'sofa', box: [8.376, 1.13, 9.976, 1.93], face: '+z', seats: 2 },
    { id: 'corner', type: 'sidetable', box: [10.256, 1.32, 10.756, 1.82], face: '+z', lamp: true },
    { id: 'coffee', type: 'coffeetable', box: [8.646, 2.45, 9.446, 3.25], face: '+z' },
    { id: 'rug', type: 'rug', box: [7.896, 1.75, 10.296, 4.15], face: '+z', flat: true },
    { id: 'dining', type: 'table', box: [6.576, 3.2, 7.276, 4.78], face: '+z' },
    { id: 'chair1', type: 'chair', box: [7.146, 3.3, 7.596, 3.72], face: '-x' },
    { id: 'chair2', type: 'chair', box: [7.146, 3.79, 7.596, 4.21], face: '-x' },
    { id: 'chair3', type: 'chair', box: [7.146, 4.28, 7.596, 4.7], face: '-x' },
    { id: 'chair4', type: 'chair', box: [6.256, 3.3, 6.706, 3.72], face: '+x' },
    { id: 'chair5', type: 'chair', box: [6.256, 3.79, 6.706, 4.21], face: '+x' },
    { id: 'chair6', type: 'chair', box: [6.256, 4.28, 6.706, 4.7], face: '+x' },
    { id: 'fridge', type: 'fridge', box: [4.976, 4.88, 5.596, 5.5], face: '+x' },
    { id: 'kitchen', type: 'kitchen', box: [4.968, 6.43, 8.016, 7.026], face: '-z', hob: [6.566, 7.206], sink: [5.336, 5.936] },
    { id: 'store1', type: 'larder', box: [8.966, 5.7, 9.388, 7.026], face: '-x' },
    { id: 'store2', type: 'larder', box: [8.138, 6.6, 8.966, 7.026], face: '-z' },
    { id: 'washer', type: 'washer', box: [4.196, 6.44, 4.796, 7.02], face: '-z' },
    { id: 'bed1', type: 'bed', box: [13.016, 2.05, 14.976, 3.71], face: '-x' },
    { id: 'night1', type: 'nightstand', box: [14.556, 1.62, 14.976, 2.03], face: '-x', lamp: true },
    { id: 'night2', type: 'nightstand', box: [14.556, 3.73, 14.976, 4.14], face: '-x' },
    { id: 'ward1', type: 'wardrobe', box: [11.041, 1.37, 11.644, 3.19], face: '+x' },
    { id: 'rug1', type: 'rug', box: [12.246, 1.75, 13.896, 4], face: '-x', flat: true },
    { id: 'bed2', type: 'bed', box: [4.786, 0.02, 6.446, 1.89], face: '+z' },
    { id: 'night3', type: 'nightstand', box: [6.466, 0.02, 6.886, 0.43], face: '+z' },
    { id: 'night4', type: 'nightstand', box: [4.346, 0.02, 4.766, 0.43], face: '+z', lamp: true },
    { id: 'ward2', type: 'wardrobe', box: [5.326, 2.47, 7.124, 3.04], face: '-z' },
    { id: 'bed3', type: 'bed', box: [0.616, 1.52, 2.546, 3.18], face: '+x' },
    { id: 'night5', type: 'nightstand', box: [0.616, 1.09, 1.036, 1.5], face: '+x', lamp: true },
    { id: 'night6', type: 'nightstand', box: [0.616, 3.2, 1.036, 3.61], face: '+x' },
    { id: 'ward3', type: 'wardrobe', box: [3.356, 0.01, 3.954, 1.82], face: '-x' },
    { id: 'rug3', type: 'rug', box: [1.496, 1.2, 3.196, 3.5], face: '-x', flat: true },
    { id: 'arm', type: 'armchair', box: [1.496, 0.28, 2.256, 1.04], face: '+z', turn: 32 },
    { id: 'wc1', type: 'wc', box: [13.516, 0, 13.876, 0.6], face: '+z' },
    { id: 'basin1', type: 'basin', box: [12.866, 0, 13.336, 0.42], face: '+z' },
    { id: 'shower1', type: 'shower', box: [14.336, 0, 14.596, 0.3], face: '+z', flat: true },
    { id: 'wc2', type: 'wc', box: [3.256, 4.85, 3.616, 5.431], face: '-z' },
    { id: 'shower2', type: 'shower', box: [4.286, 5.13, 4.546, 5.431], face: '-z', flat: true },
    { id: 'basin3', type: 'basin', box: [2.416, 5.03, 2.876, 5.431], face: '-z' },
    { id: 'wc3', type: 'wc', box: [1.836, 4.85, 2.196, 5.431], face: '-z' },
    { id: 'shower3', type: 'shower', box: [1.186, 5.13, 1.446, 5.431], face: '-z', flat: true },
  ],
};
