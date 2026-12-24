// shots.js — the four screenshot scenes behind ?shot=cover|map|boat|lighthouse. Each one sets up
// a real, deterministic game state (quest chapter, clock, player or vehicle position, camera and
// overlay flags) by writing the same state the normal game uses; the game loop then renders it
// through the ordinary draw path. The title splash is always bypassed for a preset.

import { DAY } from './config.js';
import { BOAT_DOCK, COVER_CAMERA } from './world-data.js';
import { resetNpcsToHomes } from './npcs.js';

export const SHOT_NAMES = ['cover', 'map', 'boat', 'lighthouse'];

/** Marks shards as already recovered so the HUD counter reads naturally in a scene. */
function takeShards(state, ids) {
  const q = state.quests;
  for (const id of ids) q.shardTaken[id] = true;
  q.shards = Object.keys(q.shardTaken).length;
}

/** Marks planks as already in the cart. */
function takePlanks(state, ids) {
  const q = state.quests;
  for (const id of ids) q.plankTaken[id] = true;
  q.planks = Object.keys(q.plankTaken).length;
}

/** Resets the transient presentation state before a scene is composed. */
function commonSetup(state) {
  state.splash = false;
  state.fullMap = false;
  state.cameraLock = null;
  state.waypoint = null;
  state.routeCache = null;
  state.route = null;
  state.prompt = null;
  state.dialogue = null;
  state.banner = null;
  state.toasts = [];
  state.particles = [];
  state.wake = [];
  state.activeVehicle = null;
  state.player.inVehicle = null;
  state.player.vx = 0;
  state.player.vy = 0;
  state.holdDusk = false;
  state.npcsFrozen = true;
  state.shotPilot = null;
  resetNpcsToHomes(state);
  state.cameraLock = { x: COVER_CAMERA.x, y: COVER_CAMERA.y, zoom: COVER_CAMERA.zoom };
}

/** Places the courier standing at (x,y) facing `facing`. */
function placeCourier(state, x, y, facing) {
  const p = state.player;
  p.x = x;
  p.y = y;
  p.facing = facing;
  p.moving = false;
  p.running = false;
  p.speed = 0;
  p.bob = 0;
}

/** Chapter 1: the sealed letter is in hand and Maren waits at Windmill Hill. */
function setupLetterQuest(state) {
  const q = state.quests;
  q.stage = 1;
  q.hasLetter = true;
  q.letterDelivered = false;
  q.planks = 0;
  q.plankTaken = {};
  q.bridgeRepaired = false;
  q.lampLit = false;
  q.questComplete = false;
}

/**
 * Applies a screenshot preset. Returns true when `name` is a known preset. Safe to call once
 * after the state is created and the world generated.
 */
export function applyShot(state, name) {
  if (!SHOT_NAMES.includes(name)) return false;
  state.shot = name;
  state.shotTime = 0;
  state.shotLeg = 1;
  commonSetup(state);
  const q = state.quests;

  if (name === 'cover' || name === 'map') {
    state.clock = 10.1;
    setupLetterQuest(state);
    takeShards(state, ['s1', 's5', 's10']);
    if (name === 'cover') {
      // Courier in the foreground on Village Road, looking down the lane toward the Stone Bridge.
      placeCourier(state, 1086, 1220, 0.08);
      state.cameraLock = { x: 1720, y: 950, zoom: 0.5 };
    } else {
      // Standing just west of the Stone Bridge so the route to Maren crosses half the vale on the map.
      placeCourier(state, 1300, 1196, 0);
      state.cameraLock = { x: 1580, y: 1110, zoom: 0.66 };
      state.fullMap = true;
    }
    return true;
  }

  if (name === 'boat') {
    // Chapter 2: two planks gathered; the ferry is mid-river below the Stone Bridge.
    state.clock = 15.4;
    q.stage = 2;
    q.hasLetter = false;
    q.letterDelivered = true;
    q.bridgeRepaired = false;
    q.lampLit = false;
    q.questComplete = false;
    takePlanks(state, ['p2', 'p3']);
    takeShards(state, ['s1', 's5', 's10', 's2']);
    const boat = state.vehicles.boat;
    boat.x = 1758;
    boat.y = 1466;
    boat.vx = 0;
    boat.vy = 0;
    boat.facing = -2.1;
    boat.speed = 0;
    boat.rowPhase = 0.6;
    state.player.inVehicle = 'boat';
    state.activeVehicle = boat;
    state.player.x = boat.x;
    state.player.y = boat.y;
    state.cameraLock = { x: 1680, y: 1335, zoom: 0.88 };
    return true;
  }

  // lighthouse: chapter 3 complete at dusk, beacon lit and the banner held on screen.
  state.clock = 18.6;
  q.stage = 3;
  q.hasLetter = false;
  q.letterDelivered = true;
  q.bridgeRepaired = true;
  takePlanks(state, ['p1', 'p2', 'p3', 'p4', 'p5']);
  q.plankTaken = { p1: true, p2: true, p3: true, p4: true, p5: true };
  q.planks = 5;
  q.lampLit = true;
  q.questComplete = true;
  state.holdDusk = true;
  takeShards(state, ['s1', 's2', 's3', 's4', 's5', 's6', 's7', 's8']);
  placeCourier(state, 2668, 1672, -Math.PI / 2 + 0.12);
  state.cameraLock = { x: 2505, y: 1445, zoom: 0.95 };
  state.showBanner('Beacon Lit!', 'Emberfall Vale glows again — the courier\'s oath is kept', 999, true);
  state.banner.startedAt = state.time - 1.2;
  state.banner.timer = 999;
  return true;
}

/**
 * Per-frame preset upkeep: the boat scene sails the ferry up and down the river below the bridge
 * on a short ping-pong so the wake trail and oars are always moving; the camera is pinned.
 */
export function updateShot(state, dt) {
  if (!state.shot) return;
  state.shotTime += dt;
  if (state.shot === 'boat') {
    const boat = state.vehicles.boat;
    const targetA = { x: 1758, y: 1466 };
    const targetB = { x: 1612, y: 1298 };
    const target = state.shotLeg === 0 ? targetA : targetB;
    const dx = target.x - boat.x;
    const dy = target.y - boat.y;
    const d = Math.hypot(dx, dy);
    if (d < 16) state.shotLeg = 1 - state.shotLeg;
    const len = d || 1;
    state.shotPilot = { boat: { dx: dx / len, dy: dy / len } };
    state.cameraLock = { x: 1682, y: 1336, zoom: 0.88 };
  }
}

/** Optional title-screen state (used when no ?shot is given and the splash is showing). */
export function isShotName(name) {
  return SHOT_NAMES.includes(name);
}

/** Dock coordinates kept for the help text of the boat scene. */
export const SHOT_BOAT_DOCK = BOAT_DOCK;
export const SHOT_DAY = DAY;
