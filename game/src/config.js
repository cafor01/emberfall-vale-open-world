// config.js — tuning constants for Emberfall Vale: world size, camera, movement, colours and the
// day clock. No behaviour lives here; every other module reads its numbers from this file.

export const WORLD = {
  width: 3200,
  height: 2200,
  margin: 26,
};

export const VIEW = {
  baseWidth: 1280,
  baseHeight: 800,
  zoomMin: 0.62,
  zoomMax: 1.26,
  zoomDefault: 0.82,
  zoomStep: 0.0016,
  /** How far ahead of the player's velocity the camera leads, in world pixels. */
  lookahead: 78,
  /** Camera smoothing rates (per second) for position and zoom. */
  followRate: 4.2,
  zoomRate: 6.5,
};

export const PLAYER = {
  radius: 13,
  walkSpeed: 178,
  runSpeed: 292,
  accel: 12,
  bobSpeed: 10.5,
  height: 54,
};

export const CART = {
  radius: 19,
  roadSpeed: 268,
  offroadSpeed: 128,
  accel: 7,
  /** A point counts as road when it is this close to a road centre line plus the road half width. */
  roadGrip: 12,
};

export const BOAT = {
  radius: 21,
  speed: 242,
  accel: 5.5,
  turnRate: 3.2,
  wakeLife: 1.5,
};

export const DAY = {
  startHour: 10.0,
  /** Real seconds for one full 24 hour cycle. */
  cycleSeconds: 480,
  duskHour: 19.15,
  dawnHour: 6.0,
};

export const INTERACT = {
  npcRadius: 64,
  vehicleRadius: 76,
  plankRadius: 56,
  shardRadius: 38,
  lighthouseRadius: 88,
};

export const QUEST = {
  plankTotal: 5,
  shardTotal: 10,
};

export const COLORS = {
  grass: '#7fae57',
  grassDeep: '#6a9a4a',
  grassLight: '#95bd66',
  dirt: '#d8b276',
  dirtDark: '#b98f58',
  dirtLight: '#e8cb96',
  sand: '#e6cf9d',
  waterDeep: '#256f8c',
  water: '#2f87a4',
  waterLight: '#7fd0dc',
  mountainRock: '#7d8496',
  mountainLight: '#b7becc',
  snow: '#f4f7fb',
  route: '#ffd76a',
  routeGlow: 'rgba(255, 196, 70, 0.35)',
  panel: 'rgba(17, 24, 38, 0.80)',
  panelEdge: 'rgba(255, 226, 166, 0.38)',
  gold: '#ffd479',
  text: '#fdf6e6',
  textDim: '#cdbfa3',
  ember: '#ff9a4d',
  shard: '#7fe7ff',
  danger: '#ff7a6b',
};

/** Palette used by the HUD and the draw code for player and NPC clothing. */
export const OUTFITS = {
  courier: { cloak: '#3b4fa8', cloakDark: '#2a3a82', trim: '#ffb347', hat: '#f0d9a8', pack: '#b9803f', skin: '#f2c79c' },
  elder: { cloak: '#7a5aa6', cloakDark: '#5c4085', trim: '#e8d9a8', hat: '#cbbf9c', pack: '#8a6a3a', skin: '#eac094' },
  maren: { cloak: '#4f8a5a', cloakDark: '#35643f', trim: '#f2e4b0', hat: '#d8c58c', pack: '#9a7a45', skin: '#f1c79b' },
  odo: { cloak: '#a55b34', cloakDark: '#7c4125', trim: '#ffe0a3', hat: '#8d6b4a', pack: '#6f5537', skin: '#e8b98d' },
  villager1: { cloak: '#b8514f', cloakDark: '#8c3838', trim: '#ffe2b0', hat: '#e0c894', pack: '#8a6a3a', skin: '#f0c49a' },
  villager2: { cloak: '#3f8a94', cloakDark: '#2c666e', trim: '#ffe9ba', hat: '#d9cdb0', pack: '#8a6a3a', skin: '#e6b88e' },
  villager3: { cloak: '#c08a3a', cloakDark: '#916627', trim: '#fff0c8', hat: '#b9a074', pack: '#7c603a', skin: '#f3cba4' },
  villager4: { cloak: '#6c7a52', cloakDark: '#4d5a39', trim: '#f7e6b5', hat: '#cdbb90', pack: '#8a6a3a', skin: '#dfb086' },
  villager5: { cloak: '#8d5f9c', cloakDark: '#684372', trim: '#ffe9b8', hat: '#e3d2ac', pack: '#8a6a3a', skin: '#f2c79c' },
};

/**
 * Light level for a clock hour (0..24): returns the overlay tint and strength used at dusk and
 * night. Kept mild so the default daytime scene stays bright and readable.
 */
export function lightingAt(hour) {
  const h = ((hour % 24) + 24) % 24;
  if (h >= 7.2 && h < 17.4) return { dusk: 0, night: 0, warm: 0, label: 'Day' };
  if (h >= 17.4 && h < 19.6) {
    const t = (h - 17.4) / 2.2;
    return { dusk: Math.sin(t * Math.PI) * 0.9, night: t * 0.22, warm: t, label: t < 0.55 ? 'Golden hour' : 'Dusk' };
  }
  if (h >= 19.6 || h < 5.2) {
    const t = h >= 19.6 ? Math.min(1, (h - 19.6) / 1.6) : 1;
    return { dusk: 0.35, night: 0.34 * t + 0.1, warm: 0.2, label: 'Night' };
  }
  const t = (h - 5.2) / 2.0;
  return { dusk: (1 - t) * 0.3, night: (1 - t) * 0.26, warm: (1 - t) * 0.4, label: 'Dawn' };
}

/** Formats a clock hour like 10.5 as "10:30". */
export function formatClock(hour) {
  const h = ((hour % 24) + 24) % 24;
  const hh = Math.floor(h);
  const mm = Math.floor((h - hh) * 60);
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

/** Distance label used on maps and panels: world pixels are 0.25 m each. */
export function formatDistance(worldPixels) {
  const metres = worldPixels * 0.25;
  if (metres >= 1000) return `${(metres / 1000).toFixed(1)} km`;
  return `${Math.round(metres)} m`;
}

/** Clamps a number to the closed interval [lo, hi]. */
export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}
