// render-world.js — composes the whole world frame: ground and water layers from render-terrain,
// static scenery from render-buildings, then actors (NPCs, pickups, boat, cart, courier) merged in
// one y-sorted pass so nearer things overlap farther ones. Ambient petals and fireflies, dust and
// sparks, the lighthouse beam, dusk/night tinting and the vignette finish the frame.

import { COLORS } from './config.js';
import { PLANKS, SHARDS } from './world-data.js';
import {
  applyCamera, drawBridges, drawGround, drawGroundMarkers, drawRoute, drawWake, drawWater,
  drawWorldLabels, viewBounds,
} from './render-terrain.js';
import { buildStaticItems, lighthouseLantern } from './render-buildings.js';
import {
  drawBeaconBeam, drawBoat, drawCart, drawNpc, drawPlank, drawPlayer, drawShard,
} from './render-actors.js';
import { npcQuestMarker } from './npcs.js';

/** Deterministic hash in [0,1) for placing ambient particles around the view. */
function hash(i) {
  const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
}

/** Collects every moving thing in the world as a y-sorted draw item. */
function buildActorItems(state) {
  const items = [];
  const q = state.quests;
  for (const npc of state.npcs) {
    items.push({ x: npc.x, y: npc.y, sortY: npc.y, w: 34, top: 130, draw: (ctx) => drawNpc(ctx, state, npc) });
  }
  for (const plank of PLANKS) {
    if (q.plankTaken[plank.id]) continue;
    items.push({ x: plank.x, y: plank.y, sortY: plank.y, w: 40, top: 100, draw: (ctx) => drawPlank(ctx, plank.x, plank.y, state.time) });
  }
  for (let index = 0; index < SHARDS.length; index += 1) {
    const shard = SHARDS[index];
    if (q.shardTaken[shard.id]) continue;
    items.push({ x: shard.x, y: shard.y, sortY: shard.y, w: 46, top: 80, draw: (ctx) => drawShard(ctx, shard.x, shard.y, state.time, index) });
  }
  const boat = state.vehicles.boat;
  items.push({
    x: boat.x, y: boat.y, sortY: boat.y + 4, w: 80, top: 100,
    draw: (ctx) => drawBoat(ctx, state, boat, state.activeVehicle === boat),
  });
  const cart = state.vehicles.cart;
  items.push({
    x: cart.x, y: cart.y, sortY: cart.y + 10, w: 170, top: 110,
    draw: (ctx) => drawCart(ctx, state, cart, state.activeVehicle === cart),
  });
  if (!state.activeVehicle) {
    const player = state.player;
    items.push({ x: player.x, y: player.y, sortY: player.y + 1, w: 44, top: 110, draw: (ctx) => drawPlayer(ctx, state) });
  }
  return items;
}

/** Draws scenery and actors in one depth-sorted pass, culling anything well outside the view. */
function drawScenery(ctx, state) {
  const b = viewBounds(state.camera, state.view);
  const items = buildStaticItems(state).concat(buildActorItems(state));
  items.sort((a, c) => a.sortY - c.sortY);
  const left = b.left - 150;
  const right = b.right + 150;
  const top = b.top - 460;
  const bottom = b.bottom + 120;
  for (const item of items) {
    if (item.x + item.w < left || item.x - item.w > right) continue;
    if (item.sortY < top || item.sortY - (item.top ?? 120) > bottom) continue;
    // Second, tighter vertical test: only skip when the item's whole height misses the view.
    if (item.sortY - (item.top ?? 120) > bottom) continue;
    item.draw(ctx);
  }
}

/** Dust puffs from the courier's boots and sparks from pickups or the repaired bridge. */
function drawGroundParticles(ctx, state) {
  for (const p of state.particles) {
    const k = p.age / p.life;
    if (k >= 1) continue;
    if (p.kind === 'dust') {
      ctx.fillStyle = `rgba(222, 204, 168, ${((1 - k) * 0.4).toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, p.size * (0.7 + k * 1.1), p.size * 0.6 * (0.7 + k * 1.1), 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = p.color ?? '#ffe2a0';
      ctx.globalAlpha = Math.max(0, 1 - k);
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (1 - k * 0.45), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
}

/** Drifting petals by day and blinking fireflies at dusk and night, placed around the view. */
function drawAmbientParticles(ctx, state) {
  const b = viewBounds(state.camera, state.view);
  const t = state.time;
  const L = state.lighting ?? { dusk: 0, night: 0 };
  const W = b.right - b.left + 160;
  const H = b.bottom - b.top + 140;
  const fireflyStrength = Math.min(1, (L.dusk ?? 0) * 0.85 + (L.night ?? 0) * 2.4);
  if ((L.night ?? 0) < 0.3) {
    // Petals on the breeze.
    ctx.save();
    for (let i = 0; i < 22; i += 1) {
      const speed = 13 + hash(i + 3) * 20;
      const px = b.left - 80 + (((hash(i) * W + t * speed) % W) + W) % W;
      const py = b.top - 70 + (((hash(i + 50) * H + t * speed * 0.55 + Math.sin(t * 0.9 + i) * 20) % H) + H) % H;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(t * (0.8 + hash(i + 9)) + i);
      ctx.fillStyle = i % 3 === 0 ? 'rgba(255, 244, 214, 0.82)' : i % 3 === 1 ? 'rgba(255, 198, 214, 0.8)' : 'rgba(255, 222, 150, 0.8)';
      ctx.beginPath();
      ctx.ellipse(0, 0, 3.4, 1.7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }
  if (fireflyStrength > 0.22) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 30; i += 1) {
      const blink = 0.5 + 0.5 * Math.sin(t * 2.6 + i * 1.9);
      if (blink < 0.25) continue;
      const px = b.left - 60 + (((hash(i + 7) * W + Math.sin(t * 0.5 + i * 2) * 60 + t * 9) % W) + W) % W;
      const py = b.top - 50 + (((hash(i + 27) * H + Math.sin(t * 0.7 + i) * 40 + t * 5) % H) + H) % H;
      const a = blink * fireflyStrength;
      const g = ctx.createRadialGradient(px, py, 0.5, px, py, 15);
      g.addColorStop(0, `rgba(255, 246, 170, ${(0.95 * a).toFixed(3)})`);
      g.addColorStop(0.35, `rgba(255, 226, 110, ${(0.45 * a).toFixed(3)})`);
      g.addColorStop(1, 'rgba(255, 220, 100, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(px, py, 15, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

/** Dusk wash, night tint and the soft vignette that frames the view. */
function drawScreenOverlays(ctx, state) {
  const { w, h } = state.view;
  const L = state.lighting;
  if (L) {
    if ((L.warm ?? 0) > 0.01) {
      ctx.fillStyle = `rgba(255, 150, 70, ${(0.07 * L.warm).toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
    }
    if ((L.dusk ?? 0) > 0.01) {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, `rgba(64, 42, 122, ${(0.34 * L.dusk).toFixed(3)})`);
      g.addColorStop(0.55, `rgba(110, 62, 122, ${(0.15 * L.dusk).toFixed(3)})`);
      g.addColorStop(1, `rgba(255, 148, 72, ${(0.24 * L.dusk).toFixed(3)})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }
    if ((L.night ?? 0) > 0.01) {
      ctx.fillStyle = `rgba(12, 20, 56, ${(0.42 * L.night).toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
    }
  }
  const cx = w / 2;
  const cy = h / 2;
  const vg = ctx.createRadialGradient(cx, cy, h * 0.38, cx, cy, h * 0.92);
  vg.addColorStop(0, 'rgba(8, 12, 24, 0)');
  vg.addColorStop(0.72, 'rgba(8, 12, 24, 0.12)');
  vg.addColorStop(1, 'rgba(8, 12, 24, 0.42)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, w, h);
}

/**
 * Renders one complete world frame into the canvas (everything except the HUD). The caller has
 * already reset the canvas transform; this function saves and restores around its world pass.
 */
export function renderWorld(ctx, state) {
  // Refresh NPC quest markers on the objects themselves so the actor builder stays cheap.
  for (const npc of state.npcs) npc._marker = npcQuestMarker(state, npc);

  ctx.save();
  applyCamera(ctx, state.camera, state.view);
  drawGround(ctx, state);
  drawWater(ctx, state);
  drawWake(ctx, state);
  drawBridges(ctx, state);
  if (state.route) drawRoute(ctx, state, state.route);
  drawGroundMarkers(ctx, state, state.objective);
  drawWorldLabels(ctx, state);
  drawScenery(ctx, state);

  // The lighthouse beam sweeps over the scenery once the lamp is lit.
  const lighthouse = state.world.buildings.find((b) => b.style === 'lighthouse');
  if (lighthouse) drawBeaconBeam(ctx, state, lighthouseLantern(lighthouse));

  drawGroundParticles(ctx, state);
  drawAmbientParticles(ctx, state);
  ctx.restore();

  drawScreenOverlays(ctx, state);
}

/** Small helper for other modules that want the world label colour. */
export const WORLD_TEXT_COLOR = COLORS.text;
