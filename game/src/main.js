// main.js — boots Emberfall Vale: builds the world and map base, owns the single game state,
// wires input to the courier, vehicles, quests and camera, calls the shot presets for ?shot=…,
// and runs the requestAnimationFrame loop that renders each frame.

import { DAY, VIEW, clamp, formatClock, lightingAt } from './config.js';
import { SPLASH_CAMERA, SHARDS } from './world-data.js';
import { createWorld, isOnRoad, makeRng } from './terrain.js';
import { createPlayer, updatePlayer } from './player.js';
import { boardNearestVehicle, createVehicles, dismountVehicle, updateVehicles } from './vehicles.js';
import {
  collectPlank, createQuests, currentObjective, findInteraction, talkToNpc, updateQuests, updateRoute, useLighthouse,
} from './quests.js';
import { createNpcs, updateNpcs } from './npcs.js';
import { Input } from './input.js';
import { renderWorld } from './render-world.js';
import { buildMapBase, drawFullMap, fullMapRect } from './minimap.js';
import { drawHud } from './render-hud.js';
import { computeCamera } from './render-terrain.js';
import { applyShot, updateShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

/** Canvas backing size follows the window; HUD and camera work at whatever size the view is. */
function resizeCanvas(state) {
  const w = Math.max(640, window.innerWidth);
  const h = Math.max(420, window.innerHeight);
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  state.view.w = w;
  state.view.h = h;
}

/** Builds the whole game state once. Every random choice uses seeded RNGs stored on the state. */
function createState(world, mapBase, input) {
  const state = {
    input,
    world,
    mapBase,
    view: { w: 1280, h: 800 },
    time: 0,
    rng: makeRng(90210),
    player: createPlayer(),
    vehicles: createVehicles(),
    activeVehicle: null,
    quests: createQuests(),
    npcs: createNpcs(),
    particles: [],
    wake: [],
    toasts: [],
    dialogue: null,
    banner: null,
    waypoint: null,
    route: null,
    routeCache: null,
    objective: null,
    interaction: null,
    prompt: null,
    camera: { x: SPLASH_CAMERA.x, y: SPLASH_CAMERA.y, zoom: SPLASH_CAMERA.zoom, targetZoom: SPLASH_CAMERA.zoom },
    cameraLock: { x: SPLASH_CAMERA.x, y: SPLASH_CAMERA.y, zoom: SPLASH_CAMERA.zoom },
    clock: DAY.startHour,
    clockLabel: formatClock(DAY.startHour),
    holdDusk: false,
    lighting: lightingAt(DAY.startHour),
    splash: true,
    fullMap: false,
    shot: null,
    shotTime: 0,
    shotLeg: 1,
    shotPilot: null,
    npcsFrozen: false,
    talkCount: 0,
    stats: { walked: 0 },
    shardsAll: SHARDS,
    roadCache: new Map(),
    isOnRoad: (x, y, grip = 0) => isOnRoad(world, x, y, grip),
  };
  // Floating text helpers shared by quests, vehicles and main.
  state.showToast = (text) => {
    state.toasts.push({ text, timer: 3.4 });
    if (state.toasts.length > 5) state.toasts.shift();
  };
  state.showBanner = (title, sub, life = 4.2, hold = false) => {
    state.banner = { title, sub, life, timer: life, hold, startedAt: state.time };
  };
  return state;
}

/** Converts a screen pixel to a world point for the current camera. */
function screenToWorld(state, sx, sy) {
  const cam = state.camera;
  return { x: (sx - state.view.w / 2) / cam.zoom + cam.x, y: (sy - state.view.h / 2) / cam.zoom + cam.y };
}

/** Dismisses the title splash and hands control to the player at the village square. */
function beginJourney(state) {
  if (!state.splash) return;
  state.splash = false;
  state.cameraLock = null;
  const cam = state.camera;
  cam.x = state.player.x;
  cam.y = state.player.y - 20;
  cam.zoom = VIEW.zoomDefault;
  cam.targetZoom = VIEW.zoomDefault;
  state.showBanner('Emberfall Vale', 'Find Elder Aldric at the village green — he has a letter for you', 4.2);
}

/** Gives the courier a fresh mouse waypoint at a world point. */
function setWaypoint(state, wx, wy) {
  const x = clamp(wx, 30, 3170);
  const y = clamp(wy, 30, 2170);
  state.waypoint = { x, y };
  state.showToast('Waypoint flag set — follow the orange pennant');
}

/** Handles the E key: whatever the prompt currently offers. */
function handleInteract(state) {
  if (state.dialogue) {
    // A conversation is shortened rather than chained: E dismisses the current line first.
    state.dialogue.timer = Math.min(state.dialogue.timer, 0.45);
    return;
  }
  const action = findInteraction(state);
  if (!action) {
    state.showToast('Nothing to use here. Follow the amber route to your objective.');
    return;
  }
  if (action.kind === 'dismount') dismountVehicle(state);
  else if (action.kind === 'npc') talkToNpc(state, action.npc);
  else if (action.kind === 'plank') collectPlank(state, action.plank);
  else if (action.kind === 'lighthouse') useLighthouse(state);
  else if (action.kind === 'vehicle') boardNearestVehicle(state);
}

/** Reads mouse clicks for the full map (sets a waypoint) or the world view (also sets a waypoint). */
function handleClicks(state, clicks) {
  for (const click of clicks) {
    if (state.fullMap) {
      const rect = fullMapRect(state.view);
      if (click.x >= rect.x && click.x <= rect.x + rect.w && click.y >= rect.y && click.y <= rect.y + rect.h) {
        const wx = ((click.x - rect.x) / rect.w) * 3200;
        const wy = ((click.y - rect.y) / rect.h) * 2200;
        setWaypoint(state, wx, wy);
      }
      continue;
    }
    const world = screenToWorld(state, click.x, click.y);
    setWaypoint(state, world.x, world.y);
  }
}

/** One simulation step of `dt` seconds: input, presets, movement, quests, camera and timers. */
function update(state, dt) {
  const input = state.input;
  resizeCanvas(state);

  // Screenshot presets ignore live input entirely apart from draining queues.
  if (state.shot) {
    input.takeClicks();
    input.takeWheel();
    updateShot(state, dt);
  } else if (state.splash) {
    const clicks = input.takeClicks();
    input.takeWheel();
    const start = input.consumePress('Enter') || input.consumePress('Space') || clicks.length > 0;
    if (start) beginJourney(state);
  } else {
    // Map toggle and Escape.
    if (input.consumePress('KeyM')) {
      state.fullMap = !state.fullMap;
    }
    if (input.consumePress('Escape') && state.fullMap) state.fullMap = false;

    const clicks = input.takeClicks();
    const wheel = input.takeWheel();
    if (clicks.length > 0) handleClicks(state, clicks);

    if (!state.fullMap) {
      if (wheel !== 0 && !state.cameraLock) {
        state.camera.targetZoom = clamp(state.camera.targetZoom - wheel * VIEW.zoomStep, VIEW.zoomMin, VIEW.zoomMax);
      }
      if (input.consumePress('Equal')) state.camera.targetZoom = clamp(state.camera.targetZoom + 0.08, VIEW.zoomMin, VIEW.zoomMax);
      if (input.consumePress('Minus')) state.camera.targetZoom = clamp(state.camera.targetZoom - 0.08, VIEW.zoomMin, VIEW.zoomMax);
      if (input.consumePress('KeyE')) handleInteract(state);
      updateNpcs(state, dt);
      updatePlayer(state, dt);
      updateVehicles(state, dt);
      updateQuests(state, dt);
    } else {
      // While the Traveller's Map is open the world is paused; only cosmetic timers run.
      if (state.dialogue) {
        state.dialogue.timer -= dt;
        if (state.dialogue.timer <= 0) state.dialogue = null;
      }
      if (state.quests.chapterFlash > 0) state.quests.chapterFlash = Math.max(0, state.quests.chapterFlash - dt);
    }
  }

  state.time += dt;

  // Clock: runs slowly through the day until the beacon is lit, when the dusk is held.
  if (!state.holdDusk) {
    state.clock += dt * (24 / DAY.cycleSeconds);
    if (state.clock >= 24) state.clock -= 24;
  } else {
    state.clock += (DAY.duskHour - state.clock) * Math.min(1, dt * 2);
  }
  state.clockLabel = formatClock(state.clock);
  state.lighting = lightingAt(state.clock);

  // Objective, route and prompt.
  state.objective = currentObjective(state);
  state.route = updateRoute(state, state.objective);
  state.prompt = state.splash && !state.shot ? null : findInteraction(state);
  state.interaction = state.prompt;

  // Banner timers (held banners stay until the scene ends).
  if (state.banner && !state.banner.hold) {
    state.banner.timer -= dt;
    if (state.banner.timer <= 0) state.banner = null;
  }
  // Toasts.
  for (let i = state.toasts.length - 1; i >= 0; i -= 1) {
    state.toasts[i].timer -= dt;
    if (state.toasts[i].timer <= 0) state.toasts.splice(i, 1);
  }
  // Particles: age out, cap the pool.
  for (let i = state.particles.length - 1; i >= 0; i -= 1) {
    const p = state.particles[i];
    p.age += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 1 - Math.min(1, dt * 1.4);
    p.vy += -20 * dt;
    if (p.age >= p.life) state.particles.splice(i, 1);
  }
  if (state.particles.length > 260) state.particles.splice(0, state.particles.length - 260);

  // Camera.
  if (state.splash && !state.shot) {
    // A slow drift across the vale behind the title card.
    const drift = Math.sin(state.time * 0.09) * 70;
    state.cameraLock = { x: SPLASH_CAMERA.x + drift, y: SPLASH_CAMERA.y + Math.sin(state.time * 0.06) * 18, zoom: SPLASH_CAMERA.zoom };
  }
  computeCamera(state, dt);
}

/** Draws one full frame: the world, the HUD, then the full map overlay when it is open. */
function render(state) {
  const { w, h } = state.view;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, w, h);
  renderWorld(ctx, state);
  drawHud(ctx, state);
  if (state.fullMap) drawFullMap(ctx, state);
}

/** Boots the game once the DOM is ready. */
function boot() {
  const input = new Input(canvas);
  const world = createWorld();
  const mapBase = buildMapBase(world);
  const state = createState(world, mapBase, input);

  resizeCanvas(state);
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  if (shot) applyShot(state, shot);
  else {
    // Title scene: show the vale from the cover vista behind the splash.
    state.camera.x = SPLASH_CAMERA.x;
    state.camera.y = SPLASH_CAMERA.y;
    state.camera.zoom = SPLASH_CAMERA.zoom;
    state.camera.targetZoom = SPLASH_CAMERA.zoom;
  }

  let last = performance.now();
  const frame = (now) => {
    const dt = Math.min(0.04, Math.max(0.001, (now - last) / 1000));
    last = now;
    try {
      update(state, dt);
      render(state);
    } catch (error) {
      // A single bad frame should never freeze the game; log it and keep drawing.
      console.error('Emberfall Vale frame error', error);
    }
    input.endFrame();
    window.requestAnimationFrame(frame);
  };
  window.addEventListener('resize', () => resizeCanvas(state));
  window.requestAnimationFrame(frame);

  // Small debug surface for local checks (not used by gameplay).
  window.__emberfall = {
    state,
    input,
    teleport(x, y) {
      state.player.x = x;
      state.player.y = y;
      state.camera.x = x;
      state.camera.y = y;
    },
    press(code) {
      input.pressed.add(code);
    },
    setKeys(codes) {
      input.keys = new Set(codes);
    },
    setZoom(z) {
      state.cameraLock = null;
      state.camera.targetZoom = z;
    },
  };
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => { boot(); });
else boot();
