// terrain.js — land generation and walkability for Emberfall Vale. Builds the static ground painting
// (grass, meadows, roads, sand, mountains and snow), plants the forests, and answers the questions
// movement asks: is this water, road, mountain, building or tree? Also holds the seeded RNG.

import {
  BRIDGES, BUILDINGS, CREEK, DOCK_DECK, FORESTS, LAKE, PLANKS, PROPS, RIVER, ROADS, SHARDS,
  VEHICLE_SPAWNS, VILLAGE_SQUARE, clamp,
} from './world-data.js';
import { WORLD } from './config.js';

/** Small deterministic PRNG (mulberry32). One seed gives one vale, every load. */
export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Distance from point (px,py) to segment (ax,ay)-(bx,by). */
export function pointSegmentDistance(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  let t = len2 > 0 ? ((px - ax) * dx + (py - ay) * dy) / len2 : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const cx = ax + dx * t;
  const cy = ay + dy * t;
  return Math.hypot(px - cx, py - cy);
}

/** Shortest distance from a point to an open polyline. */
export function polylineDistance(x, y, points) {
  let best = Infinity;
  for (let i = 0; i < points.length - 1; i += 1) {
    const a = points[i];
    const b = points[i + 1];
    const d = pointSegmentDistance(x, y, a[0], a[1], b[0], b[1]);
    if (d < best) best = d;
  }
  return best;
}

/** Closest point on a polyline (with arc length), used for boat wakes and shoreline rescue. */
export function closestOnPolyline(x, y, points) {
  let best = { x: 0, y: 0, dist: Infinity, seg: 0, t: 0 };
  for (let i = 0; i < points.length - 1; i += 1) {
    const a = points[i];
    const b = points[i + 1];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const len2 = dx * dx + dy * dy || 1;
    const t = clamp(((x - a[0]) * dx + (y - a[1]) * dy) / len2, 0, 1);
    const cx = a[0] + dx * t;
    const cy = a[1] + dy * t;
    const d = Math.hypot(x - cx, y - cy);
    if (d < best.dist) best = { x: cx, y: cy, dist: d, seg: i, t };
  }
  return best;
}

/** The northern mountain ridge line at a given x; land above this y is mountain. */
export function mountainLine(x) {
  return 214 + 46 * Math.sin(x * 0.0052) + 24 * Math.sin(x * 0.0135 + 1.3) + 12 * Math.sin(x * 0.031 + 0.4);
}

export function isMountainAt(x, y) {
  return x < 0 || x > WORLD.width || y < 0 || y > WORLD.height || y < mountainLine(x) + 14;
}

export function lakeDistance(x, y) {
  // Normalised radius: < 1 inside the lake ellipse. Scaled back to approximate pixels.
  const nx = (x - LAKE.cx) / LAKE.rx;
  const ny = (y - LAKE.cy) / LAKE.ry;
  return (Math.sqrt(nx * nx + ny * ny) - 1) * Math.min(LAKE.rx, LAKE.ry);
}

/** Returns which water body covers (x,y): 'lake', 'river', 'creek' or null. */
export function waterKindAt(x, y, margin = 0) {
  if (lakeDistance(x, y) < -margin) return 'lake';
  if (polylineDistance(x, y, RIVER.points) < RIVER.halfWidth + margin) return 'river';
  if (polylineDistance(x, y, CREEK.points) < CREEK.halfWidth + margin) return 'creek';
  return null;
}

export function inRect(x, y, r) {
  return x >= r.x1 && x <= r.x2 && y >= r.y1 && y <= r.y2;
}

/** A bridge deck is walkable ground laid over water. Ember Bridge only after it is repaired. */
export function bridgeDeckAt(x, y, bridgeRepaired) {
  for (const b of BRIDGES) {
    const open = b.alwaysOpen || (b.id === 'side' && bridgeRepaired);
    if (open && inRect(x, y, b)) return b;
  }
  return null;
}

/** True when (x,y) is water a person on foot would fall into. Bridge decks override water. */
export function isWaterAt(x, y, bridgeRepaired = false) {
  if (!waterKindAt(x, y)) return false;
  if (inRect(x, y, DOCK_DECK)) return false; // the pier is a deck over the lake
  return !bridgeDeckAt(x, y, bridgeRepaired);
}

/** Boat collision: the boat may only sit on open water, never on land or a bridge deck. */
export function isBoatBlocked(x, y, radius = 0) {
  const px = x;
  const py = y;
  if (px < WORLD.margin + radius || px > WORLD.width - WORLD.margin - radius) return true;
  if (py < WORLD.margin + radius || py > WORLD.height - WORLD.margin - radius) return true;
  if (bridgeDeckAt(x, y, true)) return true;
  // Sample a ring so the hull cannot poke onto land.
  if (!waterKindAt(px, py)) return true;
  if (radius > 0) {
    const r = radius * 0.82;
    if (!waterKindAt(px + r, py) || !waterKindAt(px - r, py) || !waterKindAt(px, py + r) || !waterKindAt(px, py - r)) return true;
  }
  return false;
}

/** Distance from (x,y) to the nearest open water, capped at `limit`, for shoreline checks. */
export function distanceToWater(x, y, limit = 140) {
  let best = limit;
  // Coarse ring search is enough for stepping off the boat.
  for (let r = 8; r < limit; r += 8) {
    for (let a = 0; a < 16; a += 1) {
      const ang = (a / 16) * Math.PI * 2;
      if (waterKindAt(x + Math.cos(ang) * r, y + Math.sin(ang) * r)) {
        if (r < best) best = r;
      }
    }
    if (best < limit) return best;
  }
  return best;
}

/** Footprint (movement collider) of a building: a little taller than the front wall's foot. */
export function buildingFootprint(b) {
  return { x1: b.x - b.w / 2 - 5, x2: b.x + b.w / 2 + 5, y1: b.y - b.footDepth - 4, y2: b.y + 7 };
}

/** Builds the coarse road mask used by isOnRoad and by cart speed. Cell size 8 px. */
function buildRoadMask() {
  const cell = 8;
  const cols = Math.ceil(WORLD.width / cell);
  const rows = Math.ceil(WORLD.height / cell);
  const mask = new Uint8Array(cols * rows);
  const stamp = (x, y, radius, value) => {
    const cx = Math.floor(x / cell);
    const cy = Math.floor(y / cell);
    const reach = Math.ceil(radius / cell) + 1;
    for (let iy = cy - reach; iy <= cy + reach; iy += 1) {
      if (iy < 0 || iy >= rows) continue;
      for (let ix = cx - reach; ix <= cx + reach; ix += 1) {
        if (ix < 0 || ix >= cols) continue;
        const px = ix * cell + cell / 2;
        const py = iy * cell + cell / 2;
        if (Math.hypot(px - x, py - y) <= radius) mask[iy * cols + ix] = value;
      }
    }
  };
  const stampSegment = (ax, ay, bx, by, radius, value) => {
    const len = Math.hypot(bx - ax, by - ay);
    const steps = Math.max(1, Math.ceil(len / 4));
    for (let i = 0; i <= steps; i += 1) {
      const t = i / steps;
      stamp(ax + (bx - ax) * t, ay + (by - ay) * t, radius, value);
    }
  };
  for (const road of ROADS) {
    for (let i = 0; i < road.points.length - 1; i += 1) {
      const a = road.points[i];
      const b = road.points[i + 1];
      stampSegment(a[0], a[1], b[0], b[1], road.width / 2, 1);
    }
  }
  // The village square is packed dirt too.
  for (let a = 0; a < 24; a += 1) {
    const ang = (a / 24) * Math.PI * 2;
    stamp(VILLAGE_SQUARE.x + Math.cos(ang) * VILLAGE_SQUARE.rx * 0.8, VILLAGE_SQUARE.y + Math.sin(ang) * VILLAGE_SQUARE.ry * 0.8, Math.min(VILLAGE_SQUARE.rx, VILLAGE_SQUARE.ry) * 0.8, 1);
  }
  stamp(VILLAGE_SQUARE.x, VILLAGE_SQUARE.y, Math.min(VILLAGE_SQUARE.rx, VILLAGE_SQUARE.ry) * 0.9, 1);
  return { mask, cols, rows, cell };
}

/** True when (x,y) is on a dirt road (plus up to `grip` pixels beside it). */
export function isOnRoad(world, x, y, grip = 0) {
  const { mask, cols, rows, cell } = world.roadMask;
  const sample = (sx, sy) => {
    const ix = Math.floor(sx / cell);
    const iy = Math.floor(sy / cell);
    if (ix < 0 || iy < 0 || ix >= cols || iy >= rows) return 0;
    return mask[iy * cols + ix];
  };
  if (sample(x, y)) return true;
  if (grip <= 0) return false;
  const g = grip * 0.72;
  return Boolean(sample(x + g, y) || sample(x - g, y) || sample(x, y + g) || sample(x, y - g) || sample(x + g, y + g) || sample(x - g, y - g) || sample(x + g, y - g) || sample(x - g, y + g));
}

/** Static props that block walkers: well, stalls, crates, haystacks, campfire, signposts, lamp posts. */
function blockedByProps(world, x, y, radius) {
  const { PROPS: P } = world.data;
  const well = P.well;
  if (Math.hypot(x - well.x, y - well.y) < well.r + radius) return true;
  for (const s of P.stalls) {
    if (Math.abs(x - s.x) < s.w / 2 + radius && y > s.y - 26 - radius && y < s.y + 10 + radius) return true;
  }
  for (const c of P.crates) {
    if (Math.hypot(x - c.x, y - c.y) < 9 + radius) return true;
  }
  for (const h of P.haystacks) {
    if (Math.hypot(x - h.x, y - h.y) < 17 + radius) return true;
  }
  const fire = P.campfire;
  if (Math.hypot(x - fire.x, y - fire.y) < 15 + radius) return true;
  for (const l of P.lamps) {
    if (Math.abs(x - l.x) < 6 + radius * 0.55 && Math.abs(y - l.y) < 10 + radius * 0.55) return true;
  }
  for (const s of P.signs) {
    if (Math.abs(x - s.x) < 9 + radius * 0.6 && Math.abs(y - s.y) < 8 + radius * 0.6) return true;
  }
  // Fence rails: thick segments.
  for (const f of P.fences) {
    if (pointSegmentDistance(x, y, f.x1, f.y1, f.x2, f.y2) < 5 + radius * 0.7) return true;
  }
  return false;
}

/**
 * Can a land walker of `radius` stand at (x,y)? opts.onWater lets the boat skip its own water test;
 * opts.bridgeRepaired opens Ember Bridge. Trees are handled separately as soft pushes.
 */
export function isBlockedAt(world, x, y, radius, opts = {}) {
  if (x < WORLD.margin + radius || x > WORLD.width - WORLD.margin - radius) return true;
  if (y < WORLD.margin + radius || y > WORLD.height - WORLD.margin - radius) return true;
  if (isMountainAt(x, y)) return true;
  if (!opts.onWater && isWaterAt(x, y, opts.bridgeRepaired)) return true;
  for (const b of world.buildings) {
    const f = b.footprint;
    if (x > f.x1 - radius && x < f.x2 + radius && y > f.y1 - radius && y < f.y2 + radius) return true;
  }
  if (blockedByProps(world, x, y, radius)) return true;
  return false;
}

/** Soft tree collision: if the walker overlaps a trunk, nudge them out radially. */
export function resolveTreeOverlap(world, x, y, radius) {
  const cell = world.treeGrid.cell;
  const cx = Math.floor(x / cell);
  const cy = Math.floor(y / cell);
  let px = x;
  let py = y;
  for (let iy = cy - 1; iy <= cy + 1; iy += 1) {
    for (let ix = cx - 1; ix <= cx + 1; ix += 1) {
      const bucket = world.treeGrid.cells.get(`${ix},${iy}`);
      if (!bucket) continue;
      for (const tree of bucket) {
        const dx = px - tree.x;
        const dy = py - tree.y;
        const minDist = tree.trunkR + radius * 0.7;
        const d = Math.hypot(dx, dy);
        if (d < minDist && d > 0.001) {
          const push = (minDist - d) / d;
          px += dx * push;
          py += dy * push;
        }
      }
    }
  }
  return { x: px, y: py };
}

/** Plants every forest in FORESTS, rejecting spots on water, roads, buildings and clearings. */
function plantForests(world) {
  const trees = [];
  const cells = new Map();
  const cell = 96;
  const grid = { cell, cells };
  const spacing = new Map();
  const key = (x, y) => `${Math.floor(x / 34)},${Math.floor(y / 34)}`;

  const clearanceSpots = [];
  for (const p of PLANKS) clearanceSpots.push([p.x, p.y, 46]);
  for (const s of SHARDS) clearanceSpots.push([s.x, s.y, 46]);
  clearanceSpots.push([world.data.VEHICLE_SPAWNS.cart.x, world.data.VEHICLE_SPAWNS.cart.y, 64]);
  clearanceSpots.push([world.data.VEHICLE_SPAWNS.boat.x, world.data.VEHICLE_SPAWNS.boat.y, 70]);
  clearanceSpots.push([2150, 720, 128], [2714, 1640, 118], [1682, 1948, 96], [2048, 1690, 92], [1238, 1710, 52]);
  clearanceSpots.push([2118, 1095, 46]);

  const tooCloseToTree = (x, y, minDist) => {
    const gx = Math.floor(x / 34);
    const gy = Math.floor(y / 34);
    for (let iy = gy - 2; iy <= gy + 2; iy += 1) {
      for (let ix = gx - 2; ix <= gx + 2; ix += 1) {
        const list = spacing.get(`${ix},${iy}`);
        if (!list) continue;
        for (const t of list) {
          if (Math.hypot(t.x - x, t.y - y) < minDist) return true;
        }
      }
    }
    return false;
  };

  const allowed = (x, y) => {
    if (x < 24 || x > WORLD.width - 24 || y < 24 || y > WORLD.height - 24) return false;
    if (y < mountainLine(x) + 36) return false;
    if (waterKindAt(x, y, 18)) return false;
    if (isOnRoad(world, x, y, 16)) return false;
    if (x > 416 && x < 1084 && y > 946 && y < 1596) return false; // the village and its gardens
    for (const b of world.buildings) {
      const f = b.footprint;
      if (x > f.x1 - 30 && x < f.x2 + 30 && y > f.y1 - 74 && y < f.y2 + 26) return false;
    }
    for (const [sx, sy, r] of clearanceSpots) {
      if (Math.hypot(x - sx, y - sy) < r) return false;
    }
    for (const P of [world.data.PROPS.well, ...world.data.PROPS.stalls, ...world.data.PROPS.haystacks]) {
      if (Math.hypot(x - P.x, y - P.y) < 44) return false;
    }
    return true;
  };

  for (const region of FORESTS) {
    const rng = makeRng(region.seed * 7919 + 17);
    let planted = 0;
    const attempts = region.count * 22;
    for (let i = 0; i < attempts && planted < region.count; i += 1) {
      const x = region.x1 + rng() * (region.x2 - region.x1);
      const y = region.y1 + rng() * (region.y2 - region.y1);
      if (!allowed(x, y)) continue;
      if (tooCloseToTree(x, y, region.kind === 'pine' ? 36 : 58)) continue;
      const scale = (region.kind === 'pine' ? 0.82 : 0.78) + rng() * 0.48;
      const tree = {
        x, y, kind: region.kind, scale,
        h: (region.kind === 'pine' ? 78 : 62) * scale,
        trunkR: region.kind === 'pine' ? 7.5 * scale : 8.5 * scale,
        phase: rng() * Math.PI * 2,
        sway: 0.7 + rng() * 0.6,
        tint: Math.floor(rng() * 4),
        region: region.id,
      };
      trees.push(tree);
      if (!spacing.has(key(x, y))) spacing.set(key(x, y), []);
      spacing.get(key(x, y)).push(tree);
      planted += 1;
    }
  }

  // Index into 96 px buckets for soft collision and for fast view culling.
  for (const tree of trees) {
    const k = `${Math.floor(tree.x / cell)},${Math.floor(tree.y / cell)}`;
    if (!cells.has(k)) cells.set(k, []);
    cells.get(k).push(tree);
  }
  world.trees = trees;
  world.treeGrid = grid;
}

/** Paints the static ground layer once: grass, flowers, hills, roads, sand, mountains and snow. */
function paintGround(world) {
  const canvas = document.createElement('canvas');
  canvas.width = WORLD.width;
  canvas.height = WORLD.height;
  const ctx = canvas.getContext('2d');
  const rng = makeRng(20261227);

  // 1. Grass base with a cool shift toward the northern mountains.
  const base = ctx.createLinearGradient(0, 0, 0, WORLD.height);
  base.addColorStop(0, '#86b25d');
  base.addColorStop(0.35, '#82b159');
  base.addColorStop(0.75, '#7dac55');
  base.addColorStop(1, '#76a450');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, WORLD.width, WORLD.height);

  // 2. Broad tonal patches so the meadows do not read as flat colour.
  for (let i = 0; i < 190; i += 1) {
    const x = rng() * WORLD.width;
    const y = 240 + rng() * (WORLD.height - 240);
    const rx = 70 + rng() * 190;
    const ry = rx * (0.45 + rng() * 0.4);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rng() * Math.PI);
    ctx.fillStyle = rng() < 0.5 ? 'rgba(154, 196, 104, 0.22)' : 'rgba(88, 128, 68, 0.18)';
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 3. Windmill hill and a few shoulder mounds.
  const mounds = [
    [2150, 712, 214, 132, 'rgba(163, 199, 112, 0.55)'],
    [2100, 690, 120, 72, 'rgba(182, 211, 130, 0.5)'],
    [1100, 380, 180, 96, 'rgba(128, 166, 96, 0.35)'],
    [2620, 1320, 210, 110, 'rgba(147, 186, 104, 0.35)'],
    [2500, 1960, 240, 120, 'rgba(130, 172, 96, 0.3)'],
  ];
  for (const [x, y, rx, ry, color] of mounds) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // 4. Grass tufts: thousands of tiny strokes, denser away from the village and water.
  for (let i = 0; i < 5200; i += 1) {
    const x = 12 + rng() * (WORLD.width - 24);
    const y = 250 + rng() * (WORLD.height - 270);
    if (isMountainAt(x, y)) continue;
    if (waterKindAt(x, y, -20)) continue;
    const len = 3 + rng() * 5;
    ctx.strokeStyle = rng() < 0.55 ? 'rgba(62, 98, 44, 0.4)' : 'rgba(170, 206, 116, 0.5)';
    ctx.lineWidth = 1.2 + rng();
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (rng() - 0.5) * 4, y - len);
    ctx.stroke();
  }

  // 5. Flower meadows: clusters of coloured dots, skipped on roads, water and the village.
  const flowerColors = ['#fff6e0', '#ffe066', '#ff9bb5', '#c9a7ff', '#ffb347', '#ffffff', '#ffd1dc'];
  for (let c = 0; c < 130; c += 1) {
    const cx = 60 + rng() * (WORLD.width - 120);
    const cy = 300 + rng() * (WORLD.height - 340);
    if (isMountainAt(cx, cy) || waterKindAt(cx, cy, 6) || isOnRoad(world, cx, cy, 14)) continue;
    if (cx > 420 && cx < 1080 && cy > 950 && cy < 1590) continue;
    const color = flowerColors[Math.floor(rng() * flowerColors.length)];
    const count = 8 + Math.floor(rng() * 12);
    const rx = 34 + rng() * 46;
    const ry = 20 + rng() * 26;
    for (let i = 0; i < count; i += 1) {
      const fx = cx + (rng() * 2 - 1) * rx;
      const fy = cy + (rng() * 2 - 1) * ry;
      ctx.fillStyle = color;
      ctx.globalAlpha = 0.7 + rng() * 0.3;
      ctx.beginPath();
      ctx.arc(fx, fy, 1.4 + rng() * 1.7, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;

  // 6. A worn dirt clearing around Ember Shrine.
  ctx.fillStyle = 'rgba(214, 190, 142, 0.55)';
  ctx.beginPath();
  ctx.ellipse(1682, 1948, 96, 62, 0, 0, Math.PI * 2);
  ctx.fill();

  // 7. Sand and mud rims around every water body before the roads are painted on top.
  const strokeWaterRim = (points, half, sandW, mudW) => {
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(198, 168, 112, 0.55)';
    ctx.lineWidth = half * 2 + sandW;
    ctx.beginPath();
    ctx.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i += 1) ctx.lineTo(points[i][0], points[i][1]);
    ctx.stroke();
    ctx.strokeStyle = '#e3cd9c';
    ctx.lineWidth = half * 2 + mudW;
    ctx.stroke();
  };
  strokeWaterRim(RIVER.points, RIVER.halfWidth, 30, 20);
  strokeWaterRim(CREEK.points, CREEK.halfWidth, 20, 12);
  ctx.fillStyle = 'rgba(198, 168, 112, 0.5)';
  ctx.beginPath();
  ctx.ellipse(LAKE.cx, LAKE.cy, LAKE.rx + 22, LAKE.ry + 20, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e3cd9c';
  ctx.beginPath();
  ctx.ellipse(LAKE.cx, LAKE.cy, LAKE.rx + 12, LAKE.ry + 11, 0, 0, Math.PI * 2);
  ctx.fill();

  // 8. Roads: dark shoulder, dirt body, lighter crown, then pebbles and wheel ruts.
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const roadOrder = [...ROADS].sort((a, b) => b.width - a.width);
  for (const road of roadOrder) {
    const trace = () => {
      ctx.beginPath();
      ctx.moveTo(road.points[0][0], road.points[0][1]);
      for (let i = 1; i < road.points.length; i += 1) ctx.lineTo(road.points[i][0], road.points[i][1]);
    };
    trace();
    ctx.strokeStyle = 'rgba(126, 96, 54, 0.5)';
    ctx.lineWidth = road.width + 10;
    ctx.stroke();
    trace();
    ctx.strokeStyle = '#d3ab6f';
    ctx.lineWidth = road.width;
    ctx.stroke();
    trace();
    ctx.strokeStyle = 'rgba(232, 203, 150, 0.7)';
    ctx.lineWidth = road.width * 0.5;
    ctx.stroke();
    trace();
    ctx.strokeStyle = 'rgba(176, 138, 82, 0.45)';
    ctx.lineWidth = road.width * 0.68;
    ctx.setLineDash([10, 16]);
    ctx.stroke();
    ctx.setLineDash([]);
    // Pebbles and edge wear along the road.
    for (let i = 0; i < road.points.length - 1; i += 1) {
      const a = road.points[i];
      const b = road.points[i + 1];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const steps = Math.floor(len / 14);
      for (let s = 0; s < steps; s += 1) {
        const t = rng();
        const nx = -(b[1] - a[1]) / len;
        const ny = (b[0] - a[0]) / len;
        const off = (rng() * 2 - 1) * (road.width * 0.46);
        const x = a[0] + (b[0] - a[0]) * t + nx * off;
        const y = a[1] + (b[1] - a[1]) * t + ny * off;
        ctx.fillStyle = rng() < 0.5 ? 'rgba(110, 82, 46, 0.42)' : 'rgba(244, 222, 176, 0.55)';
        ctx.beginPath();
        ctx.ellipse(x, y, 1.5 + rng() * 2.2, 1.1 + rng() * 1.4, rng() * 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // 9. The packed-dirt village square.
  ctx.fillStyle = 'rgba(126, 96, 54, 0.45)';
  ctx.beginPath();
  ctx.ellipse(VILLAGE_SQUARE.x, VILLAGE_SQUARE.y, VILLAGE_SQUARE.rx + 6, VILLAGE_SQUARE.ry + 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#d7b176';
  ctx.beginPath();
  ctx.ellipse(VILLAGE_SQUARE.x, VILLAGE_SQUARE.y, VILLAGE_SQUARE.rx, VILLAGE_SQUARE.ry, 0, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 150; i += 1) {
    const ang = rng() * Math.PI * 2;
    const rr = Math.sqrt(rng());
    const x = VILLAGE_SQUARE.x + Math.cos(ang) * rr * VILLAGE_SQUARE.rx;
    const y = VILLAGE_SQUARE.y + Math.sin(ang) * rr * VILLAGE_SQUARE.ry;
    ctx.fillStyle = rng() < 0.5 ? 'rgba(120, 90, 52, 0.4)' : 'rgba(240, 214, 168, 0.5)';
    ctx.beginPath();
    ctx.ellipse(x, y, 1.6 + rng() * 2.4, 1.2 + rng() * 1.6, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // 10. The northern mountains: rock apron, then a skyline of snowy peaks.
  const ridge = new Path2D();
  ridge.moveTo(0, WORLD.height);
  ridge.lineTo(0, mountainLine(0));
  for (let x = 0; x <= WORLD.width; x += 16) ridge.lineTo(x, mountainLine(x));
  ridge.lineTo(WORLD.width, WORLD.height);
  ridge.closePath();
  const rock = ctx.createLinearGradient(0, 40, 0, 360);
  rock.addColorStop(0, '#dfe6f1');
  rock.addColorStop(0.25, '#b0b8c9');
  rock.addColorStop(0.6, '#858da1');
  rock.addColorStop(1, '#6f7a70');
  ctx.save();
  ctx.clip(new Path2D(`M0 0 H${WORLD.width} V${mountainLine(WORLD.width) + 46} L0 ${mountainLine(0) + 46} Z`));
  ctx.fillStyle = rock;
  ctx.fillRect(0, 0, WORLD.width, 380);
  // Rock facets.
  for (let i = 0; i < 150; i += 1) {
    const x = rng() * WORLD.width;
    const baseY = mountainLine(x) + 20 + rng() * 34;
    const w = 16 + rng() * 40;
    const h = 14 + rng() * 34;
    ctx.fillStyle = rng() < 0.5 ? 'rgba(70, 78, 98, 0.34)' : 'rgba(226, 234, 244, 0.35)';
    ctx.beginPath();
    ctx.moveTo(x - w / 2, baseY);
    ctx.lineTo(x, baseY - h);
    ctx.lineTo(x + w / 2, baseY);
    ctx.closePath();
    ctx.fill();
  }
  // Snowline drifts.
  for (let i = 0; i < 90; i += 1) {
    const x = rng() * WORLD.width;
    const y = mountainLine(x) - 14 + rng() * 34;
    ctx.fillStyle = 'rgba(248, 251, 255, 0.55)';
    ctx.beginPath();
    ctx.ellipse(x, y, 20 + rng() * 46, 4 + rng() * 8, rng() * 0.5 - 0.25, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // 11. Skyline peaks behind the ridge: tall triangles with snow caps.
  for (let i = 0; i < 20; i += 1) {
    const x = 40 + i * 168 + (rng() - 0.5) * 60;
    const baseY = mountainLine(clamp(x, 0, WORLD.width)) + 26;
    const height = 150 + rng() * 120;
    const halfW = 118 + rng() * 58;
    const tipY = baseY - height;
    const g = ctx.createLinearGradient(x, tipY, x, baseY);
    g.addColorStop(0, '#eef3fa');
    g.addColorStop(0.28, '#c3cbd9');
    g.addColorStop(0.62, '#8d95a8');
    g.addColorStop(1, '#76807e');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x - halfW, baseY);
    ctx.lineTo(x - halfW * 0.28, tipY + height * 0.42);
    ctx.lineTo(x, tipY);
    ctx.lineTo(x + halfW * 0.34, tipY + height * 0.4);
    ctx.lineTo(x + halfW, baseY);
    ctx.closePath();
    ctx.fill();
    // Shadowed east face.
    ctx.fillStyle = 'rgba(64, 76, 100, 0.28)';
    ctx.beginPath();
    ctx.moveTo(x, tipY);
    ctx.lineTo(x + halfW * 0.34, tipY + height * 0.4);
    ctx.lineTo(x + halfW, baseY);
    ctx.lineTo(x + halfW * 0.15, baseY);
    ctx.closePath();
    ctx.fill();
    // Snow cap.
    ctx.fillStyle = '#fbfdff';
    ctx.beginPath();
    ctx.moveTo(x, tipY);
    ctx.lineTo(x + halfW * 0.2, tipY + height * 0.24);
    ctx.lineTo(x + halfW * 0.07, tipY + height * 0.21);
    ctx.lineTo(x - halfW * 0.02, tipY + height * 0.3);
    ctx.lineTo(x - halfW * 0.12, tipY + height * 0.22);
    ctx.lineTo(x - halfW * 0.2, tipY + height * 0.25);
    ctx.closePath();
    ctx.fill();
  }
  // Snow apron at the foot of the ridge so the peaks blend into the grass.
  for (let i = 0; i < 120; i += 1) {
    const x = rng() * WORLD.width;
    const y = mountainLine(x) + 2 + rng() * 20;
    ctx.fillStyle = 'rgba(236, 242, 249, 0.5)';
    ctx.beginPath();
    ctx.ellipse(x, y, 24 + rng() * 54, 6 + rng() * 12, rng() * 0.4 - 0.2, 0, Math.PI * 2);
    ctx.fill();
  }

  world.ground = canvas;
}

/**
 * Builds the world: paints the ground, plants the forests, and prepares colliders and lookups.
 * Everything random is seeded, so the same vale appears on every load.
 */
export function createWorld() {
  const world = {
    ground: null,
    trees: [],
    treeGrid: { cell: 96, cells: new Map() },
    roadMask: null,
    buildings: [],
    data: { PROPS, BRIDGES, ROADS, PLANKS, SHARDS, VEHICLE_SPAWNS, BUILDINGS },
  };
  world.roadMask = buildRoadMask();
  world.buildings = BUILDINGS.map((b) => ({ ...b, footprint: buildingFootprint(b) }));
  world.data.PROPS = PROPS;
  plantForests(world);
  paintGround(world);
  return world;
}
