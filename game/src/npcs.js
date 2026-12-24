// npcs.js — the people of Emberfall Vale. Spawns the named villagers at their homes, lets them
// stroll a short radius around each home (never onto water or into walls), and exposes the quest
// marker each NPC should carry above their head.

import { NPCS } from './world-data.js';
import { OUTFITS } from './config.js';
import { isBlockedAt, makeRng } from './terrain.js';

/** Creates every named NPC at their home spot with a private seeded RNG for their stroll. */
export function createNpcs() {
  return NPCS.map((def, index) => ({
    id: def.id,
    name: def.name,
    role: def.role,
    home: { x: def.home[0], y: def.home[1] },
    wander: def.wander,
    outfit: OUTFITS[def.outfit] ?? OUTFITS.villager1,
    outfitName: def.outfit,
    lines: def.lines ?? [],
    pace: def.pace ?? 30,
    x: def.home[0],
    y: def.home[1],
    facing: def.facing ?? 0,
    moving: false,
    stride: index * 1.7,
    bob: 0,
    wait: 0.6 + index * 0.45,
    target: { x: def.home[0], y: def.home[1] },
    rng: makeRng(9001 + index * 131),
  }));
}

/** Picks a fresh stroll target inside the NPC's wander circle that is walkable. */
function chooseStrollTarget(state, npc) {
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const angle = npc.rng() * Math.PI * 2;
    const radius = npc.wander * (0.35 + npc.rng() * 0.65);
    const x = npc.home.x + Math.cos(angle) * radius;
    const y = npc.home.y + Math.sin(angle) * radius;
    if (!isBlockedAt(state.world, x, y, 10, { bridgeRepaired: true })) return { x, y };
  }
  return { x: npc.home.x, y: npc.home.y };
}

/** Lets every NPC stroll, pause, and turn to face where they are walking. */
export function updateNpcs(state, dt) {
  if (state.npcsFrozen) return;
  for (const npc of state.npcs) {
    if (npc.wait > 0) {
      npc.wait -= dt;
      npc.moving = false;
      npc.bob += (0 - npc.bob) * Math.min(1, dt * 6);
      continue;
    }
    const dx = npc.target.x - npc.x;
    const dy = npc.target.y - npc.y;
    const d = Math.hypot(dx, dy);
    if (d < 3) {
      npc.wait = 1.4 + npc.rng() * 3.4;
      npc.target = chooseStrollTarget(state, npc);
      npc.moving = false;
      continue;
    }
    const step = Math.min(d, npc.pace * dt);
    npc.x += (dx / d) * step;
    npc.y += (dy / d) * step;
    npc.facing = Math.atan2(dy, dx);
    npc.moving = true;
    npc.stride += dt * (4.6 + npc.pace * 0.06);
    npc.bob = Math.abs(Math.sin(npc.stride)) * 1.6;
  }
}

/** The marker an NPC should show in the world: "!" when they have quest work, "?" while waiting. */
export function npcQuestMarker(state, npc) {
  const q = state.quests;
  if (npc.role === 'elder') {
    if (q.stage === 0) return '!';
    if (q.stage === 1) return '…';
    return null;
  }
  if (npc.role === 'maren') {
    if (q.stage === 1) return '!';
    if (q.stage >= 3) return '♥';
    return null;
  }
  if (npc.role === 'odo') {
    if (q.stage === 2 && q.planks >= 5 && !q.bridgeRepaired) return '!';
    if (q.stage === 2) return '?';
    return null;
  }
  return null;
}

/** Snaps every NPC to their home spot (used by screenshot scenes for a stable, composed frame). */
export function resetNpcsToHomes(state) {
  for (const npc of state.npcs) {
    npc.x = npc.home.x;
    npc.y = npc.home.y;
    npc.target = { x: npc.home.x, y: npc.home.y };
    npc.wait = 999;
    npc.moving = false;
    npc.bob = 0;
  }
}
