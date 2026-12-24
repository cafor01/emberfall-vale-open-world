// quests.js — the three-chapter quest chain and the optional ember-shard hunt. Owns quest state,
// the current objective, NPC conversations that advance the chain, pickups, the bridge repair and
// the beacon lighting, plus Dijkstra route finding over the world's waypoint graph.

import { INTERACT, QUEST } from './config.js';
import {
  DIALOGUE, LIGHTHOUSE_DOOR, PLANKS, QUESTS, ROUTE_EDGES, ROUTE_NODES, SHARDS,
} from './world-data.js';
import { nearbyVehicle } from './vehicles.js';

/** Quest progress starts with nothing done and ten shards to find. */
export function createQuests() {
  return {
    stage: 0,
    hasLetter: false,
    letterDelivered: false,
    planks: 0,
    plankTaken: {},
    bridgeRepaired: false,
    lampLit: false,
    questComplete: false,
    shards: 0,
    shardTaken: {},
    chapterFlash: 0,
    lastStage: 0,
  };
}

const INF = Infinity;

/** Adjacency list for the route graph; Ember Bridge edges are dropped while the bridge is broken. */
function buildAdjacency(bridgeOpen) {
  const n = ROUTE_NODES.length;
  const adj = Array.from({ length: n }, () => []);
  for (const [a, b, flag] of ROUTE_EDGES) {
    if (flag === 'side-bridge' && !bridgeOpen) continue;
    const w = Math.hypot(ROUTE_NODES[a][0] - ROUTE_NODES[b][0], ROUTE_NODES[a][1] - ROUTE_NODES[b][1]);
    adj[a].push([b, w]);
    adj[b].push([a, w]);
  }
  return adj;
}

/** Dijkstra from `start`; returns distances to every node and `prev`, the next hop toward start. */
function dijkstraFrom(start, adj) {
  const n = adj.length;
  const dist = new Array(n).fill(INF);
  const prev = new Array(n).fill(-1);
  const done = new Array(n).fill(false);
  dist[start] = 0;
  for (let iter = 0; iter < n; iter += 1) {
    let u = -1;
    let best = INF;
    for (let i = 0; i < n; i += 1) {
      if (!done[i] && dist[i] < best) {
        best = dist[i];
        u = i;
      }
    }
    if (u === -1) break;
    done[u] = true;
    for (const [v, w] of adj[u]) {
      if (dist[u] + w < dist[v]) {
        dist[v] = dist[u] + w;
        prev[v] = u;
      }
    }
  }
  return { dist, prev };
}

/** Nearest route node to a world point, restricted to the north or south side of Ember Bridge. */
function nearestNode(x, y, side) {
  let best = -1;
  let bestDist = INF;
  for (let i = 0; i < ROUTE_NODES.length; i += 1) {
    if (side === 'north' && i >= 32) continue;
    if (side === 'south' && i < 32) continue;
    const d = Math.hypot(ROUTE_NODES[i][0] - x, ROUTE_NODES[i][1] - y);
    if (d < bestDist) {
      bestDist = d;
      best = i;
    }
  }
  return best;
}

/** True when a point lies on the south bank of Ember Creek (beyond the broken bridge). */
function onSouthBank(x, y) {
  return y > 1880 || (x > 1364 && y > 1600);
}

/**
 * Route to the objective: step from the courier's position to the best boarding node on the route
 * graph, follow the cheapest chain of lanes and bridges, then walk off the graph to the target.
 * The start node is chosen by total cost (not just nearest), so the dashed line never doubles back.
 * While Ember Bridge is broken the graph is cut at the creek; a target that cannot be reached falls
 * back to a straight dashed line.
 */
export function updateRoute(state, objective) {
  const player = state.player;
  const originX = player.x;
  const originY = player.y;
  const cache = state.routeCache;
  if (
    cache && cache.key === objective.key && cache.bridge === state.quests.bridgeRepaired &&
    Math.hypot(cache.originX - originX, cache.originY - originY) < 48
  ) {
    return cache.route;
  }
  const bridgeOpen = state.quests.bridgeRepaired;
  // Ember Bridge connects node 31 (north end) and node 32 (south end).
  const playerSide = !bridgeOpen ? (onSouthBank(originX, originY) ? 'south' : 'north') : null;
  const targetSide = !bridgeOpen ? (onSouthBank(objective.x, objective.y) ? 'south' : 'north') : null;
  const to = nearestNode(objective.x, objective.y, targetSide);
  let points = [{ x: originX, y: originY }];
  let reached = false;
  if (to >= 0) {
    const adj = buildAdjacency(bridgeOpen);
    const { dist, prev } = dijkstraFrom(to, adj);
    // Among the handful of nodes nearest to the courier, pick the one with the lowest
    // (walk to node) + (graph path to target) total. Restricting to the nearest few keeps the
    // dashed line from doubling back while never jumping to a far node beside the objective.
    const nearby = [];
    for (let i = 0; i < ROUTE_NODES.length; i += 1) {
      if (playerSide === 'north' && i >= 32) continue;
      if (playerSide === 'south' && i < 32) continue;
      if (dist[i] === INF) continue;
      nearby.push({ i, d: Math.hypot(ROUTE_NODES[i][0] - originX, ROUTE_NODES[i][1] - originY) });
    }
    nearby.sort((a, b) => a.d - b.d);
    let startNode = -1;
    let bestCost = INF;
    for (const candidate of nearby.slice(0, 5)) {
      const cost = candidate.d + dist[candidate.i];
      if (cost < bestCost) {
        bestCost = cost;
        startNode = candidate.i;
      }
    }
    if (startNode >= 0) {
      const chain = [];
      for (let at = startNode; at !== -1; at = prev[at]) {
        chain.push(at);
        if (at === to) break;
      }
      if (chain[chain.length - 1] === to) {
        for (const idx of chain) points.push({ x: ROUTE_NODES[idx][0], y: ROUTE_NODES[idx][1] });
        reached = true;
      }
    }
  }
  points.push({ x: objective.x, y: objective.y });
  const route = { points, reachable: reached, key: objective.key };
  state.routeCache = { key: objective.key, bridge: bridgeOpen, originX, originY, route };
  return route;
}

/** The single active objective the HUD, minimap and dashed route all point at. */
export function currentObjective(state) {
  const q = state.quests;
  const player = state.player;
  if (q.stage === 0) {
    return {
      key: 'talk-elder', x: 692, y: 1198, label: 'Elder Aldric', chapter: 1, chapterTitle: QUESTS[0].title,
      stageLabel: 'Quest 1 / 3', text: QUESTS[0].steps[0],
    };
  }
  if (q.stage === 1) {
    return {
      key: 'deliver-maren', x: 2078, y: 704, label: 'Maren at Windmill Hill', chapter: 1, chapterTitle: QUESTS[0].title,
      stageLabel: 'Quest 1 / 3', text: QUESTS[0].steps[1],
    };
  }
  if (q.stage === 2) {
    if (q.planks < QUEST.plankTotal) {
      let best = null;
      let bestDist = INF;
      for (const plank of PLANKS) {
        if (q.plankTaken[plank.id]) continue;
        const d = Math.hypot(plank.x - player.x, plank.y - player.y);
        if (d < bestDist) {
          bestDist = d;
          best = plank;
        }
      }
      return {
        key: `plank-${best ? best.id : 'none'}`, x: best ? best.x : 700, y: best ? best.y : 1250, label: 'Oak Plank',
        chapter: 2, chapterTitle: QUESTS[1].title, stageLabel: 'Quest 2 / 3',
        text: `${QUESTS[1].steps[0]} (${q.planks} / ${QUEST.plankTotal})`,
      };
    }
    return {
      key: 'odo', x: 1238, y: 1710, label: 'Odo the Carpenter', chapter: 2, chapterTitle: QUESTS[1].title,
      stageLabel: 'Quest 2 / 3', text: QUESTS[1].steps[1],
    };
  }
  if (!q.lampLit) {
    return {
      key: 'beacon', x: LIGHTHOUSE_DOOR.x, y: LIGHTHOUSE_DOOR.y, label: 'Old Ember Lighthouse', chapter: 3,
      chapterTitle: QUESTS[2].title, stageLabel: 'Quest 3 / 3', text: QUESTS[2].steps[0],
    };
  }
  // Free roam: point at the closest ember shard still waiting to be found.
  let best = null;
  let bestDist = INF;
  for (const shard of SHARDS) {
    if (q.shardTaken[shard.id]) continue;
    const d = Math.hypot(shard.x - player.x, shard.y - player.y);
    if (d < bestDist) {
      bestDist = d;
      best = shard;
    }
  }
  if (best) {
    return {
      key: `shard-${best.id}`, x: best.x, y: best.y, label: 'Ember Shard', chapter: 3, chapterTitle: 'Free Roam',
      stageLabel: 'Free Roam', text: `Roam the vale and recover ember shards (${q.shards} / ${QUEST.shardTotal})`,
    };
  }
  return {
    key: 'roam', x: 700, y: 1210, label: 'Emberfall Village', chapter: 3, chapterTitle: 'Free Roam',
    stageLabel: 'Free Roam', text: 'Every ember shard recovered. The vale is yours to roam.',
  };
}

/** Gives the courier the elder's letter and opens the first chapter. */
function giveLetter(state) {
  const q = state.quests;
  q.stage = 1;
  q.hasLetter = true;
  state.showBanner('Letter Received', 'Carry the sealed letter to Maren at Windmill Hill', 3.4);
  flashChapter(state, 1);
}

/** Maren takes the letter and asks for the planks that will mend Ember Bridge. */
function deliverLetter(state) {
  const q = state.quests;
  q.letterDelivered = true;
  q.hasLetter = false;
  q.stage = 2;
  state.showBanner('Quest 1 Complete · The Sealed Letter', 'Chapter 2: Gather five oak planks for Odo', 4.2);
  flashChapter(state, 2);
}

/** Odo fits the five planks and Ember Bridge stands again. */
export function repairBridge(state) {
  const q = state.quests;
  if (q.bridgeRepaired) return;
  q.bridgeRepaired = true;
  q.planks = QUEST.plankTotal;
  q.stage = 3;
  state.showBanner('Ember Bridge Restored', 'Quest 2 Complete · Cross to the Ember Shrine or seek the Old Beacon', 4.6);
  flashChapter(state, 3);
  for (let i = 0; i < 26; i += 1) {
    state.particles.push({
      kind: 'spark', x: 1330 + (state.rng() - 0.5) * 70, y: 1810 + (state.rng() - 0.5) * 120,
      vx: (state.rng() - 0.5) * 70, vy: -30 - state.rng() * 60, age: 0, life: 0.8 + state.rng() * 0.6,
      size: 2 + state.rng() * 2.5, color: '#ffe2a0',
    });
  }
}

/** Light the Old Ember Lighthouse lamp, hold the sky at dusk and finish the chain. */
export function lightBeacon(state) {
  const q = state.quests;
  if (q.lampLit) return;
  q.lampLit = true;
  q.questComplete = true;
  state.clock = 19.15;
  state.holdDusk = true;
  state.showBanner('Beacon Lit!', 'Emberfall Vale glows again — the courier\'s oath is kept', 7.0, true);
  for (let i = 0; i < 48; i += 1) {
    state.particles.push({
      kind: 'spark', x: 2714 + (state.rng() - 0.5) * 110, y: 1400 + (state.rng() - 0.5) * 110,
      vx: (state.rng() - 0.5) * 90, vy: -20 - state.rng() * 70, age: 0, life: 1.0 + state.rng() * 0.9,
      size: 2 + state.rng() * 3, color: '#fff0b8',
    });
  }
}

/** A quiet HUD pulse when a chapter changes. */
function flashChapter(state, chapter) {
  state.quests.chapterFlash = 2.6;
  state.quests.lastStage = chapter;
}

/** Collects the nearest uncollected shard the courier is standing on; returns true if one was taken. */
export function collectShard(state) {
  const q = state.quests;
  const entity = state.activeVehicle ?? state.player;
  for (const shard of SHARDS) {
    if (q.shardTaken[shard.id]) continue;
    if (Math.hypot(shard.x - entity.x, shard.y - entity.y) < INTERACT.shardRadius) {
      q.shardTaken[shard.id] = true;
      q.shards += 1;
      state.showToast(`Ember shard recovered (${q.shards} / ${QUEST.shardTotal})`);
      for (let i = 0; i < 12; i += 1) {
        state.particles.push({
          kind: 'spark', x: shard.x, y: shard.y - 24, vx: (state.rng() - 0.5) * 80, vy: -20 - state.rng() * 60,
          age: 0, life: 0.7 + state.rng() * 0.4, size: 2 + state.rng() * 2, color: '#9feaff',
        });
      }
      if (q.shards === QUEST.shardTotal) {
        state.showBanner('All Ember Shards Found!', 'The old fire of Emberfall Vale burns whole again', 5.2);
      }
      return true;
    }
  }
  return false;
}

/** E-pickup of an oak plank; advances the count and tells the courier when all five are in hand. */
export function collectPlank(state, plank) {
  const q = state.quests;
  if (q.plankTaken[plank.id]) return false;
  q.plankTaken[plank.id] = true;
  q.planks += 1;
  state.showToast(`Oak plank picked up (${q.planks} / ${QUEST.plankTotal})`);
  for (let i = 0; i < 10; i += 1) {
    state.particles.push({
      kind: 'spark', x: plank.x, y: plank.y - 16, vx: (state.rng() - 0.5) * 70, vy: -24 - state.rng() * 50,
      age: 0, life: 0.6 + state.rng() * 0.4, size: 1.8 + state.rng() * 2, color: '#ffd98a',
    });
  }
  if (q.planks >= QUEST.plankTotal) {
    state.showToast('All five planks gathered — bring them to Odo at Ember Bridge.');
  }
  return true;
}

/** Conversation with an NPC: advances the quest chain when this person has work for the courier. */
export function talkToNpc(state, npc) {
  const q = state.quests;
  let text;
  if (npc.role === 'elder') {
    if (q.stage === 0) {
      giveLetter(state);
      text = DIALOGUE.elderGive[0];
      state.dialogue = { name: npc.name, text: DIALOGUE.elderGive[1], timer: 8.5 };
      return;
    }
    text = q.lampLit ? DIALOGUE.elderDone[0] : DIALOGUE.elderAgain[q.stage % DIALOGUE.elderAgain.length];
  } else if (npc.role === 'maren') {
    if (q.stage === 1) {
      deliverLetter(state);
      text = DIALOGUE.marenLetter[0];
      state.dialogue = { name: npc.name, text: DIALOGUE.marenLetter[1], timer: 9.5 };
      return;
    }
    text = q.lampLit ? DIALOGUE.marenDone[0] : q.stage === 2 ? DIALOGUE.marenPlanks[0] : DIALOGUE.marenWait[0];
  } else if (npc.role === 'odo') {
    if (q.stage === 2 && q.planks >= QUEST.plankTotal && !q.bridgeRepaired) {
      repairBridge(state);
      text = DIALOGUE.odoRepair[0];
      state.dialogue = { name: npc.name, text: DIALOGUE.odoDone[0], timer: 8.5 };
      return;
    }
    if (q.stage === 2 && q.planks < QUEST.plankTotal) {
      text = `${DIALOGUE.odoFew[0]} ${q.planks}.`;
    } else if (q.bridgeRepaired) {
      text = DIALOGUE.odoDone[0];
    } else {
      text = DIALOGUE.odoNeed[0];
    }
  } else {
    text = npc.lines[state.talkCount % npc.lines.length];
    state.talkCount += 1;
  }
  state.dialogue = { name: npc.name, text, timer: 7.5 };
}

/** What pressing E at the lighthouse door does, depending on the chapter. */
export function useLighthouse(state) {
  const q = state.quests;
  if (q.lampLit) {
    state.dialogue = { name: 'Old Ember Lighthouse', text: DIALOGUE.lighthouseLit[0], timer: 7 };
    return;
  }
  if (q.stage < 3) {
    state.dialogue = { name: 'Old Ember Lighthouse', text: DIALOGUE.lighthouseEarly[0], timer: 7 };
    return;
  }
  lightBeacon(state);
  state.dialogue = { name: 'Old Ember Lighthouse', text: 'The lamp catches, and a warm beam sweeps out across Mirror Lake and the vale beyond.', timer: 9.5 };
}

/**
 * Finds the interaction the E prompt should offer right now, in priority order: step off a
 * vehicle, talk to an NPC, pick up a plank, use the lighthouse door, then board a vehicle.
 */
export function findInteraction(state) {
  const player = state.player;
  const q = state.quests;
  if (state.activeVehicle) {
    return { kind: 'dismount', label: state.activeVehicle.kind === 'boat' ? 'Step ashore' : 'Hop off the cart' };
  }
  // NPCs first, nearest one wins.
  let npc = null;
  let npcDist = INF;
  for (const candidate of state.npcs) {
    const d = Math.hypot(candidate.x - player.x, candidate.y - player.y);
    if (d < INTERACT.npcRadius && d < npcDist) {
      npc = candidate;
      npcDist = d;
    }
  }
  if (npc) {
    let label = `Talk to ${npc.name}`;
    if (npc.role === 'elder' && q.stage === 0) label = 'Talk to Elder Aldric';
    if (npc.role === 'maren' && q.stage === 1) label = 'Deliver the letter to Maren';
    if (npc.role === 'odo' && q.stage === 2 && q.planks >= QUEST.plankTotal && !q.bridgeRepaired) label = 'Hand Odo the five planks';
    return { kind: 'npc', label, npc };
  }
  // Glowing planks.
  let plank = null;
  let plankDist = INF;
  for (const candidate of PLANKS) {
    if (q.plankTaken[candidate.id]) continue;
    const d = Math.hypot(candidate.x - player.x, candidate.y - player.y);
    if (d < INTERACT.plankRadius && d < plankDist) {
      plank = candidate;
      plankDist = d;
    }
  }
  if (plank) {
    return { kind: 'plank', label: `Pick up oak plank (${q.planks} / ${QUEST.plankTotal})`, plank };
  }
  // Lighthouse door.
  const doorDist = Math.hypot(LIGHTHOUSE_DOOR.x - player.x, LIGHTHOUSE_DOOR.y - player.y);
  if (doorDist < INTERACT.lighthouseRadius) {
    if (q.lampLit) return { kind: 'lighthouse', label: 'Admire the beacon' };
    if (q.stage >= 3) return { kind: 'lighthouse', label: 'Light the beacon' };
    return { kind: 'lighthouse', label: 'Inspect the lighthouse' };
  }
  // Vehicles.
  const vehicle = nearbyVehicle(state);
  if (vehicle) {
    return { kind: 'vehicle', label: vehicle.kind === 'boat' ? 'Board the ferry boat' : 'Mount the courier cart', vehicle };
  }
  return null;
}

/** Per-frame quest upkeep: chapter pulse, dialogue timer and automatic ember-shard pickup. */
export function updateQuests(state, dt) {
  const q = state.quests;
  if (q.chapterFlash > 0) q.chapterFlash = Math.max(0, q.chapterFlash - dt);
  if (state.dialogue) {
    state.dialogue.timer -= dt;
    if (state.dialogue.timer <= 0) state.dialogue = null;
  }
  collectShard(state);
}
