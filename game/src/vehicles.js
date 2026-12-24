// vehicles.js — the two ways to cross Emberfall Vale besides walking: the ferry boat moored at
// Mirror Lake Dock (water only, fast, leaves a wake) and the courier cart by the village market
// (fast on roads, slow on grass). Handles boarding, dismounting, motion and collision.

import { BOAT, CART, INTERACT, VIEW } from './config.js';
import { VEHICLE_SPAWNS } from './world-data.js';
import { isBlockedAt, isBoatBlocked, isWaterAt, waterKindAt } from './terrain.js';
import { moveOnLand } from './player.js';

/** Boat and cart start at their authored spawn points. */
export function createVehicles() {
  return {
    boat: {
      id: 'boat', kind: 'boat', name: 'Ferry Boat',
      x: VEHICLE_SPAWNS.boat.x, y: VEHICLE_SPAWNS.boat.y, vx: 0, vy: 0,
      facing: VEHICLE_SPAWNS.boat.facing, speed: 0, rowPhase: 0, bob: 0, boardRadius: VEHICLE_SPAWNS.boat.boardRadius,
      spawn: { x: VEHICLE_SPAWNS.boat.x, y: VEHICLE_SPAWNS.boat.y },
    },
    cart: {
      id: 'cart', kind: 'cart', name: 'Courier Cart',
      x: VEHICLE_SPAWNS.cart.x, y: VEHICLE_SPAWNS.cart.y, vx: 0, vy: 0,
      facing: VEHICLE_SPAWNS.cart.facing, speed: 0, wheelPhase: 0, hoofPhase: 0, onRoad: true, boardRadius: VEHICLE_SPAWNS.cart.boardRadius,
      spawn: { x: VEHICLE_SPAWNS.cart.x, y: VEHICLE_SPAWNS.cart.y },
      roadGrace: 0,
    },
  };
}

/** The nearest vehicle the courier can board right now, or null. */
export function nearbyVehicle(state) {
  const player = state.player;
  let best = null;
  let bestDist = Infinity;
  for (const id of ['boat', 'cart']) {
    const v = state.vehicles[id];
    const d = Math.hypot(player.x - v.x, player.y - v.y);
    if (d < v.boardRadius + INTERACT.vehicleRadius * 0.35 && d < bestDist) {
      best = v;
      bestDist = d;
    }
  }
  return best;
}

/** Reads movement input as a normalised direction (shared by both vehicles). */
function driveInput(state) {
  const keys = state.input.keys;
  let dx = 0;
  let dy = 0;
  if (keys.has('KeyW') || keys.has('ArrowUp')) dy -= 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) dy += 1;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) dx -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) dx += 1;
  const len = Math.hypot(dx, dy);
  if (len > 0) {
    dx /= len;
    dy /= len;
  }
  return { dx, dy, active: len > 0 };
}

/** Finds a dry, unblocked spot beside the boat or cart to stand on after dismounting. */
function findLandingSpot(state, vehicle) {
  const bridgeRepaired = state.quests.bridgeRepaired;
  const tries = [];
  if (vehicle.kind === 'boat') {
    // Prefer the dock side (west of the moored boat), then spiral outward for any shore.
    const dirs = [Math.PI, Math.PI * 0.75, Math.PI * 1.25, Math.PI * 0.5, Math.PI * 1.5, 0, Math.PI * 0.25, Math.PI * 1.75];
    for (let r = 24; r <= 42; r += 6) {
      for (const a of dirs) tries.push([vehicle.x + Math.cos(a) * r, vehicle.y + Math.sin(a) * r]);
    }
  } else {
    for (let r = 30; r <= 70; r += 10) {
      for (let a = 0; a < 8; a += 1) {
        const ang = vehicle.facing + Math.PI / 2 + (a / 8) * Math.PI * 2;
        tries.push([vehicle.x + Math.cos(ang) * r, vehicle.y + Math.sin(ang) * r]);
      }
    }
  }
  for (const [x, y] of tries) {
    if (!isBlockedAt(state.world, x, y, 12, { bridgeRepaired })) return { x, y };
  }
  return null;
}

/**
 * Boards the nearest vehicle if the courier is close enough. The boat can only be boarded while
 * it is moored (the courier cannot swim to it).
 */
export function boardNearestVehicle(state) {
  const vehicle = nearbyVehicle(state);
  if (!vehicle) return false;
  const player = state.player;
  if (vehicle.kind === 'boat' && isWaterAt(vehicle.x, vehicle.y, false) === false) return false;
  state.activeVehicle = vehicle;
  player.inVehicle = vehicle.id;
  player.vx = 0;
  player.vy = 0;
  if (vehicle.kind === 'boat') {
    state.showToast('You board the ferry boat. WASD rows, E steps ashore near land.');
  } else {
    state.showToast('You climb onto the courier cart. Shift is not needed — it rolls fast on roads.');
  }
  return true;
}

/** Steps off the current vehicle. Boats need dry land within reach; the cart lets you hop off. */
export function dismountVehicle(state) {
  const vehicle = state.activeVehicle;
  if (!vehicle) return false;
  const spot = findLandingSpot(state, vehicle);
  if (!spot) {
    state.showToast(vehicle.kind === 'boat' ? 'Row closer to a shore before stepping off.' : 'No room to step off here.');
    return false;
  }
  const player = state.player;
  player.x = spot.x;
  player.y = spot.y;
  player.vx = 0;
  player.vy = 0;
  player.inVehicle = null;
  state.activeVehicle = null;
  if (vehicle.kind === 'boat') {
    vehicle.vx = 0;
    vehicle.vy = 0;
    vehicle.speed = 0;
    state.showToast('You step ashore.');
  } else {
    vehicle.vx = 0;
    vehicle.vy = 0;
    vehicle.speed = 0;
    state.showToast('You hop down from the cart.');
  }
  return true;
}

/** Emits two fading wake nodes behind the boat's stern. */
function emitWake(state, boat, dt) {
  const speed = Math.hypot(boat.vx, boat.vy);
  if (speed < 24) return;
  boat.wakeTimer = (boat.wakeTimer ?? 0) - dt;
  if (boat.wakeTimer > 0) return;
  boat.wakeTimer = 0.035;
  const dirX = boat.vx / speed;
  const dirY = boat.vy / speed;
  const px = -dirY;
  const py = dirX;
  for (const side of [-1, 1]) {
    state.wake.push({
      x: boat.x - dirX * 24 + px * side * 9,
      y: boat.y - dirY * 24 + py * side * 9 + 2,
      age: 0, life: BOAT.wakeLife, size: 5, dirX, dirY, side, drift: 7 + state.rng() * 3,
    });
  }
  // A soft central foam smear makes the trail read at small zoom.
  state.wake.push({ x: boat.x - dirX * 14, y: boat.y - dirY * 14 + 2, age: 0, life: BOAT.wakeLife * 0.7, size: 9, dirX, dirY, side: 0, drift: 0 });
}

/** Advances the boat: rowing on water only, with a wake trail and a rocking bob. */
function updateBoat(state, boat, dt) {
  // Screenshot scenes can steer the ferry with a small autopilot instead of keyboard input.
  const pilot = state.shotPilot && state.shotPilot.boat;
  const keys = driveInput(state);
  const input = pilot ? { dx: pilot.dx, dy: pilot.dy, active: true } : keys;
  const targetVx = input.dx * BOAT.speed;
  const targetVy = input.dy * BOAT.speed;
  const blend = Math.min(1, BOAT.accel * dt);
  boat.vx += (targetVx - boat.vx) * blend;
  boat.vy += (targetVy - boat.vy) * blend;
  if (!input.active && Math.hypot(boat.vx, boat.vy) < 7) {
    boat.vx = 0;
    boat.vy = 0;
  }
  const stepX = boat.vx * dt;
  const stepY = boat.vy * dt;
  const r = BOAT.radius;
  let movedX = false;
  let movedY = false;
  if (stepX !== 0 && !isBoatBlocked(boat.x + stepX, boat.y, r)) {
    boat.x += stepX;
    movedX = true;
  }
  if (stepY !== 0 && !isBoatBlocked(boat.x, boat.y + stepY, r)) {
    boat.y += stepY;
    movedY = true;
  }
  if (stepX !== 0 && !movedX) boat.vx *= 0.2;
  if (stepY !== 0 && !movedY) boat.vy *= 0.2;
  boat.speed = Math.hypot(boat.vx, boat.vy);
  if (boat.speed > 12) boat.facing = Math.atan2(boat.vy, boat.vx);
  boat.rowPhase += dt * (1.6 + boat.speed * 0.016);
  boat.bob = Math.sin(state.time * 2.1 + 0.7) * 1.8;
  emitWake(state, boat, dt);
}

/** Advances the cart: quick on roads, slow on grass, blocked by water, buildings, mountains. */
function updateCart(state, cart, dt) {
  const input = driveInput(state);
  const onRoadNow = isOnRoadCached(state, cart.x, cart.y);
  // A short grace period keeps the cart from stuttering as it clips a road edge.
  if (onRoadNow) cart.roadGrace = 0.35;
  else cart.roadGrace = Math.max(0, cart.roadGrace - dt);
  cart.onRoad = cart.roadGrace > 0;
  const maxSpeed = cart.onRoad ? CART.roadSpeed : CART.offroadSpeed;
  const targetVx = input.dx * maxSpeed;
  const targetVy = input.dy * maxSpeed;
  const blend = Math.min(1, CART.accel * dt);
  cart.vx += (targetVx - cart.vx) * blend;
  cart.vy += (targetVy - cart.vy) * blend;
  if (!input.active && Math.hypot(cart.vx, cart.vy) < 9) {
    cart.vx = 0;
    cart.vy = 0;
  }
  const stepX = cart.vx * dt;
  const stepY = cart.vy * dt;
  const beforeX = cart.x;
  const beforeY = cart.y;
  const substeps = Math.max(1, Math.ceil(Math.hypot(stepX, stepY) / 9));
  let moved = false;
  for (let i = 0; i < substeps; i += 1) {
    if (moveOnLand(state, cart, stepX / substeps, 0, CART.radius)) moved = true;
    if (moveOnLand(state, cart, 0, stepY / substeps, CART.radius)) moved = true;
  }
  if (Math.abs(cart.x - beforeX) < 0.01) cart.vx *= 0.35;
  if (Math.abs(cart.y - beforeY) < 0.01) cart.vy *= 0.35;
  cart.speed = Math.hypot(cart.vx, cart.vy);
  if (input.active && moved) cart.facing = Math.atan2(input.dy, input.dx);
  cart.wheelPhase += dt * (cart.speed / 17);
  cart.hoofPhase += dt * (1.5 + cart.speed * 0.035);
  if (cart.speed > 60 && !cart.onRoad) {
    cart.dustTimer = (cart.dustTimer ?? 0) - dt;
    if (cart.dustTimer <= 0) {
      cart.dustTimer = 0.13;
      state.particles.push({
        kind: 'dust', x: cart.x + (state.rng() - 0.5) * 16, y: cart.y + 6 + (state.rng() - 0.5) * 6,
        vx: (state.rng() - 0.5) * 22, vy: -8 - state.rng() * 10, age: 0, life: 0.7, size: 7,
      });
    }
  }
}

/** Road lookup with a small cache so the cart does not re-sample the mask for every substep. */
function isOnRoadCached(state, x, y) {
  const cache = state.roadCache;
  const key = `${Math.floor(x / 8)},${Math.floor(y / 8)}`;
  if (cache.has(key)) return cache.get(key);
  const value = state.isOnRoad(x, y) || state.isOnRoad(x + CART.roadGrip, y) || state.isOnRoad(x - CART.roadGrip, y) || state.isOnRoad(x, y + CART.roadGrip) || state.isOnRoad(x, y - CART.roadGrip);
  if (cache.size > 900) cache.clear();
  cache.set(key, value);
  return value;
}

/** Updates wake and dust lifetimes, then the active vehicle and the courier riding it. */
export function updateVehicles(state, dt) {
  for (let i = state.wake.length - 1; i >= 0; i -= 1) {
    const w = state.wake[i];
    w.age += dt;
    if (w.age >= w.life) {
      state.wake.splice(i, 1);
      continue;
    }
    w.x += w.dirX * -w.drift * dt + (-w.dirY) * w.side * w.drift * dt;
    w.y += w.dirY * -w.drift * dt + w.dirX * w.side * w.drift * dt;
  }

  const active = state.activeVehicle;
  if (!active) return;
  const player = state.player;
  if (active.kind === 'boat') {
    updateBoat(state, active, dt);
    player.x = active.x;
    player.y = active.y;
    player.facing = active.facing;
    player.bob = active.bob;
    player.moving = active.speed > 20;
    player.running = false;
  } else {
    updateCart(state, active, dt);
    // The rider sits just behind the horse, on the cart bench.
    player.x = active.x - Math.cos(active.facing) * 8;
    player.y = active.y - Math.sin(active.facing) * 8 + 2;
    player.facing = active.facing;
    player.bob = Math.sin(active.hoofPhase * 2) * 1.6;
    player.moving = active.speed > 15;
    player.running = false;
  }
  state.camera.targetZoom = Math.min(VIEW.zoomMax, Math.max(VIEW.zoomDefault, VIEW.zoomDefault + 0.04));
}

/** True when the ferry is sitting in water (used for the HUD hint and boarding rules). */
export function boatAfloat(state) {
  return Boolean(waterKindAt(state.vehicles.boat.x, state.vehicles.boat.y));
}
