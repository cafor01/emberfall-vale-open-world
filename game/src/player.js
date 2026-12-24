// player.js — the courier's body and movement. Reads input axes, accelerates toward the wanted
// heading, resolves collisions against terrain (blocked tiles first, then soft tree pushes) and
// maintains facing, stride phase, bob and footstep dust for the renderer and the camera.

import { PLAYER, VIEW } from './config.js';
import { isBlockedAt, resolveTreeOverlap } from './terrain.js';

/** A fresh courier at the village square, facing east along Village Road. */
export function createPlayer() {
  return {
    x: 776,
    y: 1276,
    vx: 0,
    vy: 0,
    facing: 0,
    moveDir: 0,
    moving: false,
    running: false,
    speed: 0,
    bob: 0,
    stride: 0,
    stepTimer: 0,
    dustTimer: 0,
    height: PLAYER.height,
    lastSafe: { x: 776, y: 1276 },
    inVehicle: null,
  };
}

/** Reads the eight movement keys into a normalised world-space direction. */
function readMovementInput(state) {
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
  return { dx, dy, len: len > 0 ? 1 : 0 };
}

/**
 * Moves a land entity by (stepX, stepY) with axis-separated collision so it slides along walls.
 * `entity` needs x, y; returns true when any part of the move was possible.
 */
export function moveOnLand(state, entity, stepX, stepY, radius, opts = {}) {
  const world = state.world;
  const bridgeRepaired = state.quests.bridgeRepaired;
  let moved = false;
  const tryPos = (nx, ny) => {
    if (isBlockedAt(world, nx, ny, radius, { bridgeRepaired })) return false;
    const fixed = resolveTreeOverlap(world, nx, ny, radius);
    if (isBlockedAt(world, fixed.x, fixed.y, radius, { bridgeRepaired })) return false;
    entity.x = fixed.x;
    entity.y = fixed.y;
    return true;
  };
  if (stepX !== 0 && tryPos(entity.x + stepX, entity.y)) moved = true;
  if (stepY !== 0 && tryPos(entity.x, entity.y + stepY)) moved = true;
  return moved;
}

/** Adds a small puff of dust behind the courier's feet. */
function puffDust(state, x, y, strength) {
  state.particles.push({
    kind: 'dust', x: x + (state.rng() - 0.5) * 10, y: y + (state.rng() - 0.5) * 4,
    vx: (state.rng() - 0.5) * 16, vy: -6 - state.rng() * 10,
    age: 0, life: 0.55 + state.rng() * 0.3, size: 4 + strength * 3,
  });
}

/**
 * Advances the courier on foot. While riding a vehicle the courier's position is pinned to the
 * vehicle by vehicles.js instead, so this returns early.
 */
export function updatePlayer(state, dt) {
  const player = state.player;
  if (state.activeVehicle) {
    player.moving = false;
    player.speed = 0;
    player.vx = 0;
    player.vy = 0;
    return;
  }

  const input = readMovementInput(state);
  const wantRun = input.len > 0 && (state.input.keys.has('ShiftLeft') || state.input.keys.has('ShiftRight'));
  const maxSpeed = wantRun ? PLAYER.runSpeed : PLAYER.walkSpeed;
  const targetVx = input.dx * maxSpeed;
  const targetVy = input.dy * maxSpeed;
  const blend = Math.min(1, PLAYER.accel * dt);
  player.vx += (targetVx - player.vx) * blend;
  player.vy += (targetVy - player.vy) * blend;

  // Kill the last of the drift when there is no input so the courier stops crisply.
  if (input.len === 0 && Math.hypot(player.vx, player.vy) < 8) {
    player.vx = 0;
    player.vy = 0;
  }

  const stepX = player.vx * dt;
  const stepY = player.vy * dt;
  // At high frame times, split the move so thin fence and bridge colliders cannot be tunnelled.
  const substeps = Math.max(1, Math.ceil(Math.hypot(stepX, stepY) / 9));
  let movedX = false;
  let movedY = false;
  for (let i = 0; i < substeps; i += 1) {
    if (moveOnLand(state, player, stepX / substeps, 0, PLAYER.radius)) movedX = true;
    if (moveOnLand(state, player, 0, stepY / substeps, PLAYER.radius)) movedY = true;
  }

  player.moving = input.len > 0 && (movedX || movedY);
  player.running = wantRun;
  player.speed = Math.hypot(player.vx, player.vy);
  if (player.moving) {
    // Facing follows input direction rather than the slide so walls do not twist the character.
    player.facing = Math.atan2(input.dy, input.dx);
    player.moveDir = input.dx < -0.01 ? -1 : input.dx > 0.01 ? 1 : 0;
    const strideRate = (wantRun ? 13.5 : 10.0) * (0.55 + 0.45 * Math.min(1, player.speed / maxSpeed));
    player.stride += dt * strideRate;
    player.bob = Math.abs(Math.sin(player.stride * 0.5)) * (wantRun ? 3.4 : 2.2);
    player.lastSafe.x = player.x;
    player.lastSafe.y = player.y;
    state.stats.walked += player.speed * dt;
    player.dustTimer -= dt;
    if (player.dustTimer <= 0) {
      player.dustTimer = wantRun ? 0.12 : 0.2;
      puffDust(state, player.x - Math.cos(player.facing) * 8, player.y - Math.sin(player.facing) * 8, wantRun ? 1 : 0.45);
    }
  } else {
    player.bob += (0 - player.bob) * Math.min(1, dt * 8);
    player.stride += dt * 1.5;
  }
}

/** World point just ahead of the courier where the camera likes to look. */
export function playerLookAhead(state) {
  const player = state.player;
  const vehicle = state.activeVehicle;
  if (vehicle) {
    return { x: vehicle.x + Math.cos(vehicle.facing) * VIEW.lookahead * 0.7, y: vehicle.y + Math.sin(vehicle.facing) * VIEW.lookahead * 0.5 };
  }
  if (!player.moving) return { x: player.x, y: player.y };
  const len = Math.hypot(player.vx, player.vy) || 1;
  return { x: player.x + (player.vx / len) * VIEW.lookahead, y: player.y + (player.vy / len) * VIEW.lookahead * 0.75 };
}
