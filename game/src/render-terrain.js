// render-terrain.js — camera transform, the pre-painted ground, animated water (river, lake and
// creek), wake rings, bridge decks, the dashed objective route, ground markers and the soft place
// names painted over the world. Scenery and actors are layered on top by render-world.js.

import { COLORS, VIEW } from './config.js';
import { BRIDGES, CREEK, LAKE, LANDMARKS, RIVER } from './world-data.js';
import { clampCamera } from './world-data.js';
import { drawPill, drawQuestMarker, roundRect } from './render-actors.js';
import { playerLookAhead } from './player.js';

/** Width and height of the view in world pixels for the current camera. */
export function viewBounds(camera, view) {
  const halfW = view.w / (2 * camera.zoom);
  const halfH = view.h / (2 * camera.zoom);
  return { left: camera.x - halfW, right: camera.x + halfW, top: camera.y - halfH, bottom: camera.y + halfH, halfW, halfH };
}

/** Smoothly follows the courier (or the active vehicle) with velocity lookahead; a lock overrides. */
export function computeCamera(state, dt) {
  const cam = state.camera;
  if (state.cameraLock) {
    cam.x = state.cameraLock.x;
    cam.y = state.cameraLock.y;
    cam.zoom = state.cameraLock.zoom;
    cam.targetZoom = state.cameraLock.zoom;
    return;
  }
  const look = playerLookAhead(state);
  const k = 1 - Math.exp(-VIEW.followRate * dt);
  cam.x += (look.x - cam.x) * k;
  cam.y += (look.y - cam.y) * k;
  cam.zoom += (cam.targetZoom - cam.zoom) * (1 - Math.exp(-VIEW.zoomRate * dt));
  // Clamp to the world using the real view size, so any window aspect works.
  const halfW = state.view.w / (2 * cam.zoom);
  const halfH = state.view.h / (2 * cam.zoom);
  const loX = Math.min(halfW, 3200 - halfW);
  const hiX = Math.max(3200 - halfW, halfW);
  const loY = Math.min(halfH, 2200 - halfH);
  const hiY = Math.max(2200 - halfH, halfH);
  cam.x = Math.max(loX, Math.min(hiX, cam.x));
  cam.y = Math.max(loY, Math.min(hiY, cam.y));
}

/** Sets the canvas transform to world space for this frame's camera. */
export function applyCamera(ctx, camera, view) {
  ctx.translate(view.w / 2, view.h / 2);
  ctx.scale(camera.zoom, camera.zoom);
  ctx.translate(-camera.x, -camera.y);
}

/** Multiplies a #rrggbb colour toward black (amt < 0) or white (amt > 0); cached for speed. */
const shadeCache = new Map();
export function shade(hex, amt) {
  const key = `${hex}|${amt}`;
  const hit = shadeCache.get(key);
  if (hit) return hit;
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) & 255;
  let g = (n >> 8) & 255;
  let b = n & 255;
  if (amt >= 0) {
    r += (255 - r) * amt;
    g += (255 - g) * amt;
    b += (255 - b) * amt;
  } else {
    r *= 1 + amt;
    g *= 1 + amt;
    b *= 1 + amt;
  }
  const out = `rgb(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)})`;
  shadeCache.set(key, out);
  return out;
}

/** Draws the visible part of the pre-painted ground canvas (grass, flowers, roads, sand, peaks). */
export function drawGround(ctx, state) {
  const b = viewBounds(state.camera, state.view);
  const world = state.world;
  const left = Math.max(0, Math.floor(b.left - 10));
  const top = Math.max(0, Math.floor(b.top - 10));
  const right = Math.min(world.ground.width, Math.ceil(b.right + 10));
  const bottom = Math.min(world.ground.height, Math.ceil(b.bottom + 10));
  ctx.fillStyle = '#6c9a52';
  ctx.fillRect(b.left - 20, b.top - 20, b.right - b.left + 40, b.bottom - b.top + 40);
  if (right > left && bottom > top) {
    ctx.drawImage(world.ground, left, top, right - left, bottom - top, left, top, right - left, bottom - top);
  }
}

/** Builds a closed, round-capped water polygon around a polyline (half width on each side). */
function waterPolygon(points, half) {
  const left = [];
  const right = [];
  for (let i = 0; i < points.length; i += 1) {
    const prev = points[Math.max(0, i - 1)];
    const next = points[Math.min(points.length - 1, i + 1)];
    let tx = next[0] - prev[0];
    let ty = next[1] - prev[1];
    const len = Math.hypot(tx, ty) || 1;
    tx /= len;
    ty /= len;
    const nx = -ty;
    const ny = tx;
    const w = half + (i > 0 && i < points.length - 1 ? 7 : 0);
    left.push([points[i][0] + nx * w, points[i][1] + ny * w]);
    right.push([points[i][0] - nx * w, points[i][1] - ny * w]);
  }
  const path = new Path2D();
  path.moveTo(left[0][0], left[0][1]);
  for (let i = 1; i < left.length; i += 1) path.lineTo(left[i][0], left[i][1]);
  for (let i = right.length - 1; i >= 0; i -= 1) path.lineTo(right[i][0], right[i][1]);
  path.closePath();
  const a = points[0];
  path.moveTo(a[0] + half, a[1]);
  path.arc(a[0], a[1], half, 0, Math.PI * 2);
  const z = points[points.length - 1];
  path.moveTo(z[0] + half, z[1]);
  path.arc(z[0], z[1], half, 0, Math.PI * 2);
  return path;
}

/** Combined clip path for every water body, built once. */
let waterPathCache = null;
function waterPath() {
  if (waterPathCache) return waterPathCache;
  const path = new Path2D();
  path.ellipse(LAKE.cx, LAKE.cy, LAKE.rx, LAKE.ry, 0, 0, Math.PI * 2);
  path.addPath(waterPolygon(RIVER.points, RIVER.halfWidth));
  path.addPath(waterPolygon(CREEK.points, CREEK.halfWidth));
  waterPathCache = path;
  return path;
}

/**
 * Animated water: base teal, a deep basin gradient under Mirror Lake, two layers of drifting
 * highlight dashes clipped to the water, then a thin foam line along the shore.
 */
export function drawWater(ctx, state) {
  const t = state.time;
  const b = viewBounds(state.camera, state.view);
  const path = waterPath();
  ctx.save();
  ctx.clip(path);
  ctx.fillStyle = COLORS.water;
  ctx.fillRect(b.left - 20, b.top - 20, b.right - b.left + 40, b.bottom - b.top + 40);
  const lg = ctx.createRadialGradient(LAKE.cx, LAKE.cy + 24, 30, LAKE.cx, LAKE.cy, LAKE.rx);
  lg.addColorStop(0, 'rgba(20, 82, 116, 0.9)');
  lg.addColorStop(0.65, 'rgba(32, 108, 140, 0.42)');
  lg.addColorStop(1, 'rgba(80, 170, 190, 0.12)');
  ctx.fillStyle = lg;
  ctx.fillRect(b.left - 20, b.top - 20, b.right - b.left + 40, b.bottom - b.top + 40);
  // River bed: slightly darker in the middle of the channel.
  const riverGrad = ctx.createLinearGradient(b.left, 0, b.right, 0);
  riverGrad.addColorStop(0, 'rgba(24, 92, 122, 0.22)');
  riverGrad.addColorStop(0.5, 'rgba(24, 92, 122, 0.05)');
  riverGrad.addColorStop(1, 'rgba(24, 92, 122, 0.22)');
  ctx.fillStyle = riverGrad;
  ctx.fillRect(b.left - 20, b.top - 20, b.right - b.left + 40, b.bottom - b.top + 40);

  // Layer 1: soft drifting wave dashes.
  ctx.lineCap = 'round';
  const top = Math.floor(b.top / 26) * 26 - 26;
  const left = b.left - 120;
  const width = b.right - b.left + 240;
  for (let y = top; y < b.bottom + 20; y += 26) {
    const rowShift = Math.sin(t * 0.85 + y * 0.042) * 30 - t * 20 + ((y * 53) % 84);
    const start = left - (((rowShift % 84) + 84) % 84);
    let index = 0;
    for (let x = start; x < left + width; x += 84) {
      const wobble = Math.sin(t * 1.3 + x * 0.012 + y * 0.02);
      const alpha = 0.15 + 0.17 * (0.5 + 0.5 * wobble);
      const len = 18 + 13 * ((index * 5 + y) % 3);
      ctx.strokeStyle = `rgba(190, 240, 246, ${alpha.toFixed(3)})`;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(x, y + wobble * 2.4);
      ctx.lineTo(x + len, y + wobble * 2.4 - 1.5);
      ctx.stroke();
      index += 1;
    }
  }
  // Layer 2: sparse bright glints moving the other way.
  for (let y = Math.floor(b.top / 46) * 46 - 18; y < b.bottom + 20; y += 46) {
    const shift = t * 26 + ((y * 31) % 110);
    const start = left - (((shift % 110) + 110) % 110);
    for (let x = start; x < left + width; x += 110) {
      const glint = 0.5 + 0.5 * Math.sin(t * 2.2 + x * 0.03 + y * 0.1);
      if (glint < 0.45) continue;
      ctx.fillStyle = `rgba(236, 252, 255, ${(0.22 + glint * 0.36).toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(x, y + Math.sin(t * 1.6 + x * 0.01) * 2, 5.5, 1.8, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  // Shore foam line: a clean light rim so water edges read at small zoom.
  ctx.save();
  ctx.strokeStyle = 'rgba(226, 248, 250, 0.55)';
  ctx.lineWidth = 3;
  ctx.stroke(path);
  ctx.restore();
}

/** Expanding wake rings and foam left behind the ferry boat. */
export function drawWake(ctx, state) {
  for (const w of state.wake) {
    const k = w.age / w.life;
    const alpha = (1 - k) * 0.6;
    if (alpha <= 0.01) continue;
    const rx = w.size + k * 22;
    const ry = rx * 0.55;
    ctx.strokeStyle = `rgba(236, 251, 253, ${alpha.toFixed(3)})`;
    ctx.lineWidth = 2.6 * (1 - k * 0.5);
    ctx.beginPath();
    ctx.ellipse(w.x, w.y, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
    if (k < 0.35) {
      ctx.fillStyle = `rgba(240, 252, 254, ${(alpha * 0.5).toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(w.x, w.y, rx * 0.55, ry * 0.55, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/** The stone bridge deck over the Emberflow, and Ember Bridge (whole or broken) over the creek. */
export function drawBridges(ctx, state) {
  for (const bridge of BRIDGES) {
    if (bridge.kind === 'stone') drawStoneBridge(ctx, bridge);
    else drawWoodBridge(ctx, bridge, state.quests.bridgeRepaired, state.time);
  }
}

function drawStoneBridge(ctx, b) {
  const { x1, x2, y1, y2 } = b;
  const w = x2 - x1;
  const h = y2 - y1;
  // Deck.
  ctx.fillStyle = '#c9bca4';
  ctx.fillRect(x1, y1, w, h);
  const grad = ctx.createLinearGradient(0, y1, 0, y2);
  grad.addColorStop(0, 'rgba(255, 255, 255, 0.22)');
  grad.addColorStop(0.5, 'rgba(255, 255, 255, 0)');
  grad.addColorStop(1, 'rgba(70, 58, 40, 0.24)');
  ctx.fillStyle = grad;
  ctx.fillRect(x1, y1, w, h);
  // Slab joints.
  ctx.strokeStyle = 'rgba(92, 80, 62, 0.42)';
  ctx.lineWidth = 2;
  for (let x = x1 + 22; x < x2; x += 26) {
    ctx.beginPath();
    ctx.moveTo(x, y1 + 8);
    ctx.lineTo(x, y2 - 8);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(x1, (y1 + y2) / 2);
  ctx.lineTo(x2, (y1 + y2) / 2);
  ctx.stroke();
  // Parapets along the up-screen and down-screen edges.
  for (const py of [y1 - 6, y2 - 6]) {
    ctx.fillStyle = '#b3a58c';
    ctx.fillRect(x1 - 6, py, w + 12, 12);
    ctx.strokeStyle = 'rgba(86, 72, 52, 0.6)';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(x1 - 6, py, w + 12, 12);
    // Stone posts.
    for (const px of [x1 - 4, x1 + w / 2 - 7, x2 - 10]) {
      ctx.fillStyle = '#c8ba9f';
      ctx.fillRect(px, py - 6, 14, 20);
      ctx.strokeStyle = 'rgba(86, 72, 52, 0.65)';
      ctx.strokeRect(px, py - 6, 14, 20);
    }
  }
  // End steps.
  ctx.fillStyle = 'rgba(96, 80, 56, 0.35)';
  ctx.fillRect(x1 - 6, y1, 6, h);
  ctx.fillRect(x2, y1, 6, h);
}

function drawWoodBridge(ctx, b, repaired, time) {
  const { x1, x2, y1, y2 } = b;
  const w = x2 - x1;
  const h = y2 - y1;
  if (!repaired) {
    // Ember Bridge is broken: only the two stubs on either bank remain, with splintered ends.
    const stub = 46;
    for (const [sy, dy] of [[y1, 1], [y2 - stub, -1]]) {
      ctx.fillStyle = '#a97b48';
      ctx.fillRect(x1, sy, w, stub);
      ctx.strokeStyle = 'rgba(92, 58, 28, 0.6)';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(x1, sy, w, stub);
      for (let y = sy + 11; y < sy + stub; y += 12) {
        ctx.beginPath();
        ctx.moveTo(x1 + 2, y);
        ctx.lineTo(x2 - 2, y);
        ctx.stroke();
      }
      // Jagged splinters along the broken edge.
      const edge = dy === 1 ? sy + stub : sy;
      ctx.fillStyle = '#c59457';
      for (let i = 0; i < 5; i += 1) {
        const sx = x1 + 5 + i * ((w - 10) / 4.5);
        ctx.beginPath();
        ctx.moveTo(sx, edge - dy * 2);
        ctx.lineTo(sx + 5, edge + dy * (9 + (i % 3) * 5));
        ctx.lineTo(sx + 11, edge - dy * 2);
        ctx.closePath();
        ctx.fill();
      }
      // Corner posts still standing on the broken ends.
      for (const px of [x1 - 2, x2 - 7]) {
        ctx.fillStyle = '#7c5a34';
        ctx.fillRect(px, edge - dy * 4 - (dy === 1 ? 0 : 18), 9, 22);
        ctx.strokeStyle = 'rgba(50, 32, 14, 0.6)';
        ctx.lineWidth = 1.4;
        ctx.strokeRect(px, edge - dy * 4 - (dy === 1 ? 0 : 18), 9, 22);
      }
    }
    // Loose boards bobbing in the gap.
    const bob = Math.sin(time * 1.7) * 1.8;
    ctx.save();
    ctx.translate(x1 + w * 0.38, y1 + stub + 24 + bob);
    ctx.rotate(0.5);
    ctx.fillStyle = '#c0905a';
    ctx.fillRect(-17, -4, 34, 8);
    ctx.strokeStyle = 'rgba(70, 44, 20, 0.6)';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(-17, -4, 34, 8);
    ctx.restore();
    ctx.save();
    ctx.translate(x1 + w * 0.64, y2 - stub - 22 - bob * 0.7);
    ctx.rotate(-0.62);
    ctx.fillStyle = '#a97b48';
    ctx.fillRect(-13, -3.5, 26, 7);
    ctx.strokeRect(-13, -3.5, 26, 7);
    ctx.restore();
    // A warning rope across the northern approach.
    ctx.fillStyle = '#7c5a34';
    ctx.fillRect(x1 - 12, y1 - 4, 8, 26);
    ctx.fillRect(x2 + 4, y1 - 4, 8, 26);
    ctx.strokeStyle = '#e6d3ac';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(x1 - 8, y1 + 6);
    ctx.quadraticCurveTo((x1 + x2) / 2, y1 + 22, x2 + 8, y1 + 6);
    ctx.stroke();
    // A little painted warning plank.
    ctx.fillStyle = '#e2cb9d';
    roundRect(ctx, (x1 + x2) / 2 - 22, y1 + 4, 44, 17, 4);
    ctx.fill();
    ctx.strokeStyle = 'rgba(74, 48, 24, 0.85)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = '#7c2f2a';
    ctx.font = '800 10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('BRIDGE OUT', (x1 + x2) / 2, y1 + 13);
    return;
  }
  // Repaired deck: fresh oak planks laid north-south with rope rails on both sides.
  ctx.fillStyle = '#d0a363';
  ctx.fillRect(x1, y1, w, h);
  const grad = ctx.createLinearGradient(x1, 0, x2, 0);
  grad.addColorStop(0, 'rgba(255, 240, 200, 0.3)');
  grad.addColorStop(0.5, 'rgba(255, 255, 255, 0)');
  grad.addColorStop(1, 'rgba(70, 44, 20, 0.28)');
  ctx.fillStyle = grad;
  ctx.fillRect(x1, y1, w, h);
  ctx.strokeStyle = 'rgba(84, 54, 26, 0.55)';
  ctx.lineWidth = 1.5;
  for (let y = y1 + 8; y < y2; y += 11) {
    ctx.beginPath();
    ctx.moveTo(x1 + 2, y);
    ctx.lineTo(x2 - 2, y);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(74, 46, 22, 0.85)';
  ctx.lineWidth = 2;
  ctx.strokeRect(x1, y1, w, h);
  for (const rx of [x1 + 6, x2 - 6]) {
    ctx.strokeStyle = '#f1e2bd';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(rx, y1 - 8);
    ctx.quadraticCurveTo(rx + (rx < 1330 ? -5 : 5), (y1 + y2) / 2, rx, y2 + 8);
    ctx.stroke();
    for (const f of [0, 0.25, 0.5, 0.75, 1]) {
      const py = y1 - 8 + f * (y2 - y1 + 16);
      ctx.fillStyle = '#7c5a34';
      ctx.fillRect(rx - 4, py - 16, 8, 22);
      ctx.strokeStyle = 'rgba(50, 32, 14, 0.6)';
      ctx.lineWidth = 1.3;
      ctx.strokeRect(rx - 4, py - 16, 8, 22);
    }
  }
  // Fresh timber glow at both ends.
  for (const ey of [y1, y2 - 7]) {
    ctx.fillStyle = '#e2b877';
    ctx.fillRect(x1 - 2, ey, w + 4, 7);
    ctx.strokeStyle = 'rgba(74, 46, 22, 0.8)';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(x1 - 2, ey, w + 4, 7);
  }
}

/** The amber dashed route from the courier to the current objective, with a soft under-glow. */
export function drawRoute(ctx, state, route) {
  if (!route || route.points.length < 2) return;
  const pts = route.points;
  const trace = () => {
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i].x, pts[i].y);
  };
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  trace();
  ctx.strokeStyle = COLORS.routeGlow;
  ctx.lineWidth = 13;
  ctx.stroke();
  ctx.setLineDash([18, 14]);
  ctx.lineDashOffset = -((state.time * 38) % 32);
  trace();
  ctx.strokeStyle = 'rgba(52, 34, 10, 0.55)';
  ctx.lineWidth = 7.5;
  ctx.stroke();
  trace();
  ctx.strokeStyle = COLORS.route;
  ctx.lineWidth = 3.6;
  ctx.stroke();
  ctx.setLineDash([]);
  // Small chevron at the start so the line reads as direction, not just a path.
  const a = pts[0];
  const b2 = pts[1];
  const ang = Math.atan2(b2.y - a.y, b2.x - a.x);
  ctx.translate(a.x + Math.cos(ang) * 44, a.y + Math.sin(ang) * 44);
  ctx.rotate(ang);
  ctx.fillStyle = COLORS.route;
  ctx.beginPath();
  ctx.moveTo(12, 0);
  ctx.lineTo(-6, -8);
  ctx.lineTo(-2, 0);
  ctx.lineTo(-6, 8);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** Pulsing rings, the floating objective diamond and the player's mouse waypoint flag. */
export function drawGroundMarkers(ctx, state, objective) {
  const t = state.time;
  // Objective ring on the ground.
  if (objective) {
    const pulse = 0.5 + 0.5 * Math.sin(t * 3.4);
    ctx.save();
    ctx.strokeStyle = `rgba(255, 214, 110, ${0.55 + pulse * 0.35})`;
    ctx.lineWidth = 3.4;
    ctx.setLineDash([10, 8]);
    ctx.lineDashOffset = -t * 22;
    ctx.beginPath();
    ctx.ellipse(objective.x, objective.y + 2, 30 + pulse * 7, 15 + pulse * 3, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = `rgba(255, 214, 110, ${0.10 + pulse * 0.08})`;
    ctx.beginPath();
    ctx.ellipse(objective.x, objective.y + 2, 28, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // Floating diamond well above the target so it clears houses and trees.
    const lift = objective.key === 'beacon' ? 96 : 74;
    drawQuestMarker(ctx, objective.key === 'talk-elder' || objective.key === 'deliver-maren' || objective.key === 'odo' ? '!' : '★', objective.x, objective.y - lift, t, '#ffd15c');
  }
  // Mouse waypoint.
  if (state.waypoint) {
    const w = state.waypoint;
    const pulse = 0.5 + 0.5 * Math.sin(t * 3.0);
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 138, 92, 0.85)';
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 7]);
    ctx.beginPath();
    ctx.ellipse(w.x, w.y, 20 + pulse * 5, 10 + pulse * 2.5, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    // Flag pole and pennant.
    ctx.strokeStyle = '#f6ead0';
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(w.x, w.y);
    ctx.lineTo(w.x, w.y - 52);
    ctx.stroke();
    ctx.fillStyle = '#ff8a5c';
    ctx.beginPath();
    ctx.moveTo(w.x, w.y - 52);
    ctx.lineTo(w.x + 30, w.y - 42);
    ctx.lineTo(w.x, w.y - 32);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(80, 30, 14, 0.6)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.restore();
    drawPill(ctx, 'Waypoint', w.x, w.y - 58, { font: '700 12px system-ui, sans-serif', bg: 'rgba(70, 30, 20, 0.82)', color: '#ffd9c2', padX: 7, padY: 3 });
  }
}

/** Soft serif place names laid over the landscape (they read as painted map labels). */
export function drawWorldLabels(ctx, state) {
  const b = viewBounds(state.camera, state.view);
  ctx.save();
  for (const lm of LANDMARKS) {
    const x = lm.x + lm.labelDx;
    const y = lm.y + lm.labelDy;
    if (x < b.left - 180 || x > b.right + 180 || y < b.top - 60 || y > b.bottom + 60) continue;
    const strong = lm.icon === 'water' || lm.icon === 'mountain';
    drawPill(ctx, lm.name, x, y, {
      font: 'italic 700 16px Georgia, "Times New Roman", serif',
      bg: strong ? 'rgba(18, 30, 44, 0.38)' : 'rgba(22, 28, 44, 0.48)',
      color: strong ? 'rgba(236, 248, 250, 0.9)' : 'rgba(255, 244, 220, 0.94)',
      padX: 11, padY: 4, radius: 7,
    });
  }
  ctx.restore();
}
