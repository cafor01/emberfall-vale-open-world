// world-data.js — the authored geography of Emberfall Vale: river, lake and creek, roads, bridges,
// village buildings, props, forests, landmarks, quest pickups, NPC homes, vehicle spawns and the
// waypoint graph used for route finding. Pure data and tiny lookup helpers; no drawing here.

import { VIEW } from './config.js';

export const WORLD_NAME = 'Emberfall Vale';
export const WORLD_CENTER = { x: 1720, y: 1000 };

/** The river runs from the northern snowfields to Mirror Lake; the lake sits in the south-east. */
export const RIVER = {
  name: 'Emberflow',
  halfWidth: 62,
  points: [
    [1150, 140], [1230, 330], [1340, 560], [1450, 850], [1520, 1080], [1560, 1190],
    [1650, 1360], [1800, 1515], [2000, 1600], [2120, 1630], [2330, 1690],
  ],
};

export const LAKE = { name: 'Mirror Lake', cx: 2330, cy: 1690, rx: 310, ry: 225 };

/** A shallow creek forks west from the lake; Ember Bridge (broken at first) is its only crossing. */
export const CREEK = {
  name: 'Ember Creek',
  halfWidth: 34,
  points: [
    [2130, 1720], [1960, 1790], [1780, 1800], [1540, 1795], [1330, 1810], [1120, 1880],
    [1000, 1990], [960, 2200],
  ],
};

/** Dirt roads, in the order they are drawn (wider first so lanes sit on top). */
export const ROADS = [
  {
    id: 'village-road', name: 'Village Road', width: 56, kind: 'main',
    points: [[690, 1262], [800, 1250], [1000, 1232], [1210, 1205], [1360, 1190], [1470, 1182], [1560, 1180], [1660, 1178], [1780, 1160], [1880, 1095]],
  },
  {
    id: 'south-lane', name: 'Creek Lane', width: 44, kind: 'lane',
    points: [[760, 1290], [800, 1420], [860, 1560], [980, 1660], [1130, 1722], [1230, 1745], [1305, 1750], [1330, 1762], [1330, 1862], [1404, 1906], [1550, 1928], [1660, 1912]],
  },
  {
    id: 'windmill-road', name: 'Windmill Road', width: 44, kind: 'lane',
    points: [[1880, 1095], [1920, 930], [2010, 790], [2100, 700], [2150, 660]],
  },
  {
    id: 'lighthouse-road', name: 'Beacon Road', width: 44, kind: 'lane',
    points: [[1880, 1095], [2000, 1190], [2160, 1270], [2350, 1350], [2520, 1440], [2640, 1540], [2712, 1600]],
  },
  {
    id: 'dock-path', name: 'Dock Path', width: 36, kind: 'path',
    points: [[1772, 1163], [1800, 1300], [1840, 1430], [1900, 1540], [1975, 1620], [2010, 1682]],
  },
  {
    id: 'hall-lane', name: 'Hall Lane', width: 34, kind: 'path',
    points: [[690, 1262], [668, 1226], [654, 1190]],
  },
];

/** The party square in the middle of the village is trodden dirt. */
export const VILLAGE_SQUARE = { x: 742, y: 1258, rx: 112, ry: 78 };

export const BRIDGES = [
  {
    id: 'stone', name: 'Stone Bridge', kind: 'stone', x1: 1452, x2: 1668, y1: 1150, y2: 1210,
    labelX: 1560, labelY: 1118, alwaysOpen: true,
  },
  {
    id: 'side', name: 'Ember Bridge', kind: 'wood', x1: 1298, x2: 1362, y1: 1738, y2: 1878,
    labelX: 1330, labelY: 1706, alwaysOpen: false,
  },
];

/**
 * Buildings. x,y is the centre of the front wall's foot; footDepth is how far the footprint reaches
 * up-screen from there. Styles pick the drawing routine in render-world.js.
 */
export const BUILDINGS = [
  { id: 'hall', name: 'Elder Hall', x: 640, y: 1168, w: 152, wallH: 58, roofH: 46, footDepth: 48, style: 'hall', roof: '#b5482f', wall: '#ecdcb8', door: '#6b4426', chimney: true, label: true },
  { id: 'inn', name: 'Wayfarer Inn', x: 822, y: 1002, w: 142, wallH: 58, roofH: 46, footDepth: 46, style: 'hall', roof: '#8a4d3a', wall: '#f0e0bf', door: '#5f3d22', chimney: true, label: true },
  { id: 'house-b', name: 'Blue-Roof Cottage', x: 852, y: 1112, w: 112, wallH: 46, roofH: 40, footDepth: 44, style: 'gable', roof: '#3f6a8f', wall: '#f0dfbd', door: '#6b4426', chimney: true },
  { id: 'house-c', name: 'Baker Cottage', x: 548, y: 1345, w: 104, wallH: 44, roofH: 40, footDepth: 42, style: 'gable', roof: '#c9772f', wall: '#ecdcb8', door: '#6b4426', chimney: true },
  { id: 'house-d', name: 'Smithy', x: 888, y: 1338, w: 118, wallH: 48, roofH: 42, footDepth: 44, style: 'gable', roof: '#8f3f3a', wall: '#ead8b4', door: '#5b3a22', chimney: true },
  { id: 'house-e', name: 'Green Cottage', x: 705, y: 1460, w: 100, wallH: 44, roofH: 38, footDepth: 42, style: 'gable', roof: '#4d7a55', wall: '#eedfbe', door: '#6b4426', chimney: true },
  { id: 'house-f', name: 'Red-Roof Cottage', x: 930, y: 1484, w: 108, wallH: 46, roofH: 40, footDepth: 42, style: 'gable', roof: '#b5482f', wall: '#f2e3c4', door: '#6b4426', chimney: true },
  { id: 'house-g', name: 'Hill Cottage', x: 470, y: 1208, w: 98, wallH: 42, roofH: 36, footDepth: 42, style: 'gable', roof: '#3f6a8f', wall: '#e9d8b6', door: '#6b4426', chimney: false },
  { id: 'windmill', name: 'Windmill', x: 2150, y: 664, w: 76, wallH: 156, roofH: 36, footDepth: 46, style: 'windmill', roof: '#8a4d3a', wall: '#f1e3c3', door: '#5f3d22', label: true },
  { id: 'lighthouse', name: 'Old Ember Lighthouse', x: 2714, y: 1616, w: 62, wallH: 252, roofH: 54, footDepth: 30, style: 'lighthouse', roof: '#7c2f2a', wall: '#f5efe2', door: '#4a3320', label: true },
  { id: 'shrine', name: 'Ember Shrine', x: 1682, y: 1950, w: 86, wallH: 40, roofH: 0, footDepth: 30, style: 'ruin', roof: '#7d8496', wall: '#9aa1b0', label: true },
  { id: 'shed', name: "Odo's Shed", x: 1156, y: 1688, w: 74, wallH: 36, roofH: 28, footDepth: 34, style: 'gable', roof: '#8a6a4a', wall: '#d9c39a', door: '#5f3d22', chimney: false },
];

/** Village furniture and landmarks that are drawn as props and may block movement. */
export const PROPS = {
  well: { x: 752, y: 1240, r: 24, name: 'Village Well' },
  stalls: [
    { x: 838, y: 1194, w: 58, awning: '#d8563f', name: 'Produce Stall' },
    { x: 880, y: 1292, w: 58, awning: '#3f7f9a', name: 'Cloth Stall' },
  ],
  lamps: [
    { x: 700, y: 1228 }, { x: 910, y: 1216 }, { x: 1120, y: 1202 }, { x: 1352, y: 1184 },
    { x: 1712, y: 1146 }, { x: 1886, y: 1128 }, { x: 2010, y: 1172 }, { x: 2580, y: 1492 },
    { x: 2668, y: 1580 }, { x: 816, y: 1330 }, { x: 1968, y: 1600 }, { x: 2010, y: 736 },
  ],
  signs: [
    { x: 1016, y: 1200, text: 'Emberfall Village' },
    { x: 1722, y: 1134, text: 'Windmill ↑  Lighthouse →  Dock ↓', twoLines: true },
    { x: 1904, y: 1006, text: 'Windmill Hill ↑' },
    { x: 2386, y: 1318, text: 'Old Beacon →' },
    { x: 1108, y: 1688, text: 'Ember Bridge →' },
    { x: 786, y: 1372, text: 'Ember Bridge ↓  Shrine' },
    { x: 2018, y: 1642, text: 'Mirror Lake Dock' },
    { x: 1150, y: 372, text: 'Snowfield Road — closed' },
  ],
  fences: [
    { x1: 498, y1: 1424, x2: 606, y2: 1424 }, { x1: 606, y1: 1424, x2: 606, y2: 1502 },
    { x1: 498, y1: 1424, x2: 498, y2: 1502 }, { x1: 498, y1: 1502, x2: 606, y2: 1502 },
    { x1: 972, y1: 1398, x2: 1074, y2: 1398 }, { x1: 1074, y1: 1398, x2: 1074, y2: 1464 },
    { x1: 972, y1: 1398, x2: 972, y2: 1464 },
    { x1: 522, y1: 1152, x2: 588, y2: 1152 }, { x1: 588, y1: 1152, x2: 588, y2: 1120 },
  ],
  haystacks: [ { x: 1012, y: 1300 }, { x: 520, y: 1272 }, { x: 1034, y: 1436 } ],
  crates: [ { x: 946, y: 1312 }, { x: 930, y: 1328 }, { x: 812, y: 1176 }, { x: 878, y: 1738 }, { x: 862, y: 1752 } ],
  dock: { x1: 2000, y1: 1666, x2: 2096, y2: 1708, name: 'Mirror Lake Dock' },
  campfire: { x: 2118, y: 1095 },
  boatRack: { x: 2052, y: 1728 },
};

/** Pine forests and copses. terrain.js plants trees inside each box, avoiding water, roads and buildings. */
export const FORESTS = [
  { id: 'north-pines', x1: 80, y1: 290, x2: 1120, y2: 930, count: 104, kind: 'pine', seed: 11 },
  { id: 'east-pines', x1: 1860, y1: 300, x2: 3020, y2: 600, count: 86, kind: 'pine', seed: 23 },
  { id: 'creek-woods', x1: 80, y1: 1620, x2: 980, y2: 2140, count: 84, kind: 'pine', seed: 37 },
  { id: 'lake-pines', x1: 1400, y1: 1980, x2: 2620, y2: 2150, count: 46, kind: 'pine', seed: 41 },
  { id: 'northing', x1: 1300, y1: 260, x2: 2300, y2: 470, count: 40, kind: 'pine', seed: 53 },
  { id: 'village-meadow', x1: 140, y1: 980, x2: 430, y2: 1240, count: 20, kind: 'oak', seed: 67 },
  { id: 'lake-east', x1: 2700, y1: 1200, x2: 3120, y2: 1460, count: 18, kind: 'oak', seed: 71 },
];

/** Named places shown on the full map, the minimap and as soft world labels. */
export const LANDMARKS = [
  { id: 'village', name: 'Emberfall Village', x: 700, y: 1210, icon: 'village', labelDx: -118, labelDy: -190 },
  { id: 'windmill', name: 'Windmill Hill', x: 2150, y: 640, icon: 'windmill', labelDx: 0, labelDy: -330 },
  { id: 'lighthouse', name: 'Old Ember Lighthouse', x: 2714, y: 1580, icon: 'lighthouse', labelDx: 0, labelDy: -388 },
  { id: 'bridge', name: 'Stone Bridge', x: 1560, y: 1176, icon: 'bridge', labelDx: 0, labelDy: -66 },
  { id: 'sidebridge', name: 'Ember Bridge', x: 1330, y: 1810, icon: 'bridge', labelDx: 0, labelDy: -108 },
  { id: 'lake', name: 'Mirror Lake', x: 2330, y: 1700, icon: 'water', labelDx: 0, labelDy: -30 },
  { id: 'dock', name: 'Mirror Lake Dock', x: 2048, y: 1686, icon: 'dock', labelDx: -56, labelDy: -46 },
  { id: 'shrine', name: 'Ember Shrine', x: 1682, y: 1946, icon: 'shrine', labelDx: 0, labelDy: -104 },
  { id: 'snow', name: 'Frostspine Peaks', x: 1180, y: 170, icon: 'mountain', labelDx: 0, labelDy: 22 },
  { id: 'flow', name: 'Emberflow River', x: 1390, y: 760, icon: 'water', labelDx: 0, labelDy: 0 },
];

/** Roads split into a looping map label set; the full map writes these names along the routes. */
export const MAP_LABELS = [
  { text: 'Emberfall Village', x: 690, y: 1062 },
  { text: 'Windmill Hill', x: 2040, y: 560 },
  { text: 'Old Ember Lighthouse', x: 2640, y: 1780 },
  { text: 'Stone Bridge', x: 1560, y: 1128 },
  { text: 'Ember Bridge', x: 1330, y: 1712 },
  { text: 'Ember Shrine', x: 1682, y: 1924 },
  { text: 'Mirror Lake', x: 2330, y: 1712 },
  { text: 'Mirror Lake Dock', x: 1975, y: 1722 },
  { text: 'Frostspine Peaks', x: 1180, y: 120 },
  { text: 'Emberflow River', x: 1386, y: 690 },
];

/** Five oak planks for the Ember Bridge, scattered along roads and meadows. */
export const PLANKS = [
  { id: 'p1', x: 652, y: 1568, note: 'South meadow' },
  { id: 'p2', x: 1128, y: 1132, note: 'North meadow' },
  { id: 'p3', x: 1344, y: 1004, note: 'Bridge meadow' },
  { id: 'p4', x: 1958, y: 1014, note: 'Windmill road' },
  { id: 'p5', x: 2268, y: 1322, note: 'Beacon road' },
];

/** Ten ember shards: the optional discovery goal, spread across the whole vale. */
export const SHARDS = [
  { id: 's1', x: 498, y: 1022, note: 'West meadow' },
  { id: 's2', x: 1152, y: 1352, note: 'Riverside' },
  { id: 's3', x: 1372, y: 1560, note: 'Creek meadow' },
  { id: 's4', x: 1704, y: 1908, note: 'Ember Shrine' },
  { id: 's5', x: 1826, y: 956, note: 'Junction copse' },
  { id: 's6', x: 2292, y: 512, note: 'Windmill hilltop' },
  { id: 's7', x: 2610, y: 1252, note: 'Beacon ridge' },
  { id: 's8', x: 2802, y: 1752, note: 'Lighthouse point' },
  { id: 's9', x: 2452, y: 1992, note: 'South-east meadow' },
  { id: 's10', x: 1608, y: 618, note: 'North pines' },
];

/** Named NPCs. home is where they live; wander is the radius of their stroll; outfit keys into OUTFITS. */
export const NPCS = [
  { id: 'elder', name: 'Elder Aldric', role: 'elder', home: [692, 1198], wander: 24, outfit: 'elder', pace: 26, facing: 0 },
  { id: 'maren', name: 'Maren the Windmill Keeper', role: 'maren', home: [2078, 704], wander: 22, outfit: 'maren', pace: 30, facing: Math.PI / 2 },
  { id: 'odo', name: 'Odo the Carpenter', role: 'odo', home: [1238, 1710], wander: 18, outfit: 'odo', pace: 26, facing: 0 },
  { id: 'bram', name: 'Bram the Baker', role: 'villager', home: [806, 1302], wander: 34, outfit: 'villager1', pace: 34, lines: ['Fresh loaves at dawn, warm all day.', 'If you pass the Inn, tell them Bram sent you.'] },
  { id: 'sable', name: 'Sable the Trader', role: 'villager', home: [912, 1190], wander: 28, outfit: 'villager2', pace: 32, lines: ['I trade in river pearls and windmill flour.', 'They say the Old Beacon has not burned in a hundred years.'] },
  { id: 'fern', name: 'Old Fern', role: 'villager', home: [700, 1338], wander: 36, outfit: 'villager3', pace: 22, lines: ['Mind the creek south of the village — the bridge is out.', 'Ten ember shards were lost when the beacon went dark.'] },
  { id: 'pip', name: 'Pip', role: 'villager', home: [1062, 1296], wander: 22, outfit: 'villager4', pace: 46, lines: ['I can run faster than the old cart! ...Almost.', 'Maren up at the windmill knows every cloud by name.'] },
  { id: 'hollis', name: 'Hollis the Smith', role: 'villager', home: [602, 1282], wander: 28, outfit: 'villager5', pace: 30, lines: ['Odo needs good oak for that bridge. Five planks, he says.', 'A rowboat will take you across Mirror Lake quicker than the road.'] },
];

/** Boat and cart spawn points. The cart is a horse-drawn courier cart parked by the market. */
export const VEHICLE_SPAWNS = {
  boat: { x: 2114, y: 1700, facing: Math.PI, name: 'Ferry Boat', boardRadius: 76 },
  cart: { x: 945, y: 1237, facing: 0, name: 'Courier Cart', boardRadius: 80 },
};

/** Where the lighthouse door is; standing near it and pressing E lights the beacon in chapter 3. */
export const LIGHTHOUSE_DOOR = { x: 2714, y: 1602 };

/** The dock where the ferry is moored; used for prompts and the HUD hint. */
export const BOAT_DOCK = { x: 2092, y: 1687 };

/** The wooden pier over Mirror Lake is walkable ground, like a bridge, so the ferry is easy to reach. */
export const DOCK_DECK = { x1: 2000, y1: 1666, x2: 2096, y2: 1708 };

/** Waypoint graph for route finding. Each node is [x, y, name]; edges reference node indices. */
export const ROUTE_NODES = [
  [700, 1260, 'Village Square'], [1000, 1232, 'Village East'], [1210, 1205, 'Mill Lane'], [1360, 1190, 'Bridge West'],
  [1470, 1182, 'Bridge Approach'], [1560, 1180, 'Stone Bridge'], [1660, 1178, 'Bridge East'], [1780, 1160, 'East Bank'],
  [1880, 1095, 'Three Ways'], [1920, 930, 'Windmill Road'], [2010, 790, 'Hill Foot'], [2100, 700, 'Hill Path'],
  [2150, 655, 'Windmill Door'], [2000, 1190, 'Beacon Road'], [2160, 1270, 'Beacon Lane'], [2350, 1350, 'Beacon Ridge'],
  [2520, 1440, 'Beacon Bend'], [2640, 1540, 'Beacon Steps'], [2712, 1600, 'Lighthouse Door'], [1772, 1163, 'Dock Turn'],
  [1800, 1300, 'Dock Path North'], [1840, 1430, 'Dock Path Mid'], [1900, 1540, 'Dock Path South'], [1975, 1620, 'Shore Path'],
  [2010, 1682, 'Mirror Lake Dock'], [760, 1292, 'Creek Lane North'], [800, 1420, 'Creek Lane Mid'], [860, 1560, 'Creek Lane South'],
  [980, 1660, 'Creek Bend'], [1130, 1722, 'Carpenter Way'], [1230, 1745, "Odo's Shed"], [1330, 1752, 'Ember Bridge North'],
  [1330, 1870, 'Ember Bridge South'], [1404, 1906, 'South Bank'], [1550, 1928, 'Shrine Walk'], [1660, 1910, 'Ember Shrine'],
];

export const ROUTE_EDGES = [
  [0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8],
  [8, 9], [9, 10], [10, 11], [11, 12],
  [8, 13], [13, 14], [14, 15], [15, 16], [16, 17], [17, 18],
  [7, 19], [19, 20], [20, 21], [21, 22], [22, 23], [23, 24],
  [0, 25], [25, 26], [26, 27], [27, 28], [28, 29], [29, 30], [30, 31],
  [31, 32, 'side-bridge'], [32, 33], [33, 34], [34, 35],
];

/** The three interlocking quests, by chapter. */
export const QUESTS = [
  {
    chapter: 1, title: 'The Sealed Letter',
    intro: 'Elder Aldric has a sealed letter for Maren, keeper of Windmill Hill.',
    steps: ['Speak with Elder Aldric at the village green', 'Carry the sealed letter to Maren at Windmill Hill'],
  },
  {
    chapter: 2, title: 'Mending the Way',
    intro: 'Odo the carpenter can rebuild Ember Bridge — once someone finds five sound oak planks.',
    steps: ['Gather oak planks for Ember Bridge', 'Bring the five planks to Odo at Ember Bridge'],
  },
  {
    chapter: 3, title: 'The Ember Beacon',
    intro: 'The Old Ember Lighthouse has stood dark for a century. At dusk, light its lamp.',
    steps: ['Reach the Old Ember Lighthouse at dusk and light its beacon'],
  },
];

/** Talk lines keyed by NPC role and situation. quests.js picks the right list. */
export const DIALOGUE = {
  elderGive: [
    'Courier! Perfect timing. Carry this sealed letter to Maren at Windmill Hill — and mind the Stone Bridge.',
    'The old beacon has been dark too long. One thing at a time, though: Maren first.',
  ],
  elderAgain: [
    'Maren keeps the windmill on the hill beyond the Stone Bridge. Follow the amber dashes.',
    'News travels slowly in the vale. That letter will speed it up.',
  ],
  elderDone: ['You lit the beacon! I can see it from my porch. The vale owes you, courier.'],
  marenLetter: [
    'A letter from Aldric? At last! ... Odo needs oak planks to mend Ember Bridge. Five should do it.',
    'The planks were scattered along the lanes. Bring them to Odo and the south road will open again.',
  ],
  marenWait: ['Aldric sent word? Bring the letter up the hill and I will read it by the mill wheel.'],
  marenPlanks: ['Five planks for Odo. Look along the lanes — some still glow with ember dust.'],
  marenDone: ['The lamp burns again! The whole vale can find its way home tonight.'],
  odoNeed: ['Ember Bridge is out. Bring me five sound oak planks and I will have her standing by nightfall.'],
  odoFew: ['Not enough planks yet, courier. I count only'],
  odoRepair: ['Five good planks! Stand back — a few swings and Ember Bridge will carry you to the old shrine.'],
  odoDone: ['She held. Cross south and see what the old shrine has kept for you.'],
  lighthouseDark: ['The lamp is cold. The keeper is long gone... yet the wick still looks new.'],
  lighthouseEarly: ['The beacon waits for dusk. Rest, explore, gather shards — the lamp will keep.'],
  lighthouseLit: ['The beacon sweeps the vale. Ships far out on the water will see it.'],
  lockedBridge: ['The planks are gone. I cannot cross here until the bridge is mended.'],
};

/** Generic world tips shown on the loading splash and in the help strip. */
export const CONTROLS = [
  ['WASD / Arrows', 'Walk the vale'],
  ['Shift', 'Run'],
  ['E', 'Talk · pick up · board · light'],
  ['M', 'Full map'],
  ['Click', 'Set waypoint'],
  ['Wheel', 'Zoom'],
];

/** Default camera framing for the title splash: the same vista the cover shot uses. */
export const SPLASH_CAMERA = { x: 1720, y: 950, zoom: 0.52 };
export const COVER_CAMERA = { x: 1720, y: 950, zoom: 0.5 };

/** Clamp helpers shared by camera and vehicles. */
export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

/** Camera centre limits for a given zoom so the view never leaves the world. */
export function clampCamera(x, y, zoom) {
  const halfW = VIEW.baseWidth / (2 * zoom);
  const halfH = VIEW.baseHeight / (2 * zoom);
  const loX = Math.min(halfW, 3200 - halfW);
  const hiX = Math.max(3200 - halfW, halfW);
  const loY = Math.min(halfH, 2200 - halfH);
  const hiY = Math.max(2200 - halfH, halfH);
  return { x: clamp(x, loX, hiX), y: clamp(y, loY, hiY) };
}
