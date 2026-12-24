// minimap.js — the two maps of Emberfall Vale: a small corner minimap that tracks the courier,
// and the full-screen Traveller's Map overlay (M). Both are painted from the same generated map
// base, so the map matches the world, and both show landmarks, the quest marker, the dashed route,
// the mouse waypoint, vehicles and the player's heading.

import { COLORS, formatClock, formatDistance } from './config.js';
import {
  BRIDGES, BUILDINGS, CREEK, LAKE, LANDMARKS, MAP_LABELS, RIVER, ROADS, VILLAGE_SQUARE,
} from './world-data.js';
import { mountainLine } from './terrain.js';
import { roundRect } from './render-actors.js';

/** Scale of the generated map base canvas: 1280 x 880 for a 3200 x 2200 world. */
const BASE_W = 1280;
const BASE_H = 880;
const S = BASE_W / 3200;

/** Paints the stylised parchment-style map base once: land, forests, water, roads, peaks, village. */
export function buildMapBase(world) {
  const canvas = document.createElement('canvas');
  canvas.width = BASE_W;
  canvas.height = BASE_H;
  const ctx = canvas.getContext('2d');
  ctx.scale(S, S);

  // Land wash.
  const land = ctx.createLinearGradient(0, 0, 0, 2200);
  land.addColorStop(0, '#a7c47e');
  land.addColorStop(0.45, '#96bb6c');
  land.addColorStop(1, '#86ad5e');
  ctx.fillStyle = land;
  ctx.fillRect(0, 0, 3200, 2200);

  // Soft field patches for texture.
  const fields = [
    [780, 1380, 300, 200, 'rgba(196, 210, 130, 0.35)'], [1320, 1040, 260, 180, 'rgba(190, 206, 128, 0.3)'],
    [1900, 900, 240, 190, 'rgba(182, 204, 122, 0.3)'], [2500, 1900, 340, 170, 'rgba(196, 212, 138, 0.3)'],
    [420, 760, 280, 220, 'rgba(120, 156, 92, 0.25)'], [2900, 1100, 260, 240, 'rgba(190, 206, 128, 0.28)'],
    [1200, 580, 300, 260, 'rgba(120, 156, 92, 0.25)'], [900, 1900, 320, 220, 'rgba(116, 150, 90, 0.28)'],
  ];
  for (const [x, y, rx, ry, color] of fields) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Forests: a soft canopy mass behind the individual tree dots.
  for (const tree of world.trees) {
    ctx.fillStyle = tree.kind === 'pine' ? 'rgba(52, 104, 68, 0.55)' : 'rgba(74, 122, 62, 0.45)';
    ctx.beginPath();
    ctx.arc(tree.x, tree.y, tree.kind === 'pine' ? 21 : 17, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const tree of world.trees) {
    ctx.fillStyle = tree.kind === 'pine' ? 'rgba(34, 84, 56, 0.75)' : 'rgba(58, 104, 52, 0.7)';
    ctx.beginPath();
    ctx.arc(tree.x, tree.y, tree.kind === 'pine' ? 8 : 7, 0, Math.PI * 2);
    ctx.fill();
  }

  // Sand rims then water bodies.
  const strokeWater = (points, half, width, color) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i += 1) ctx.lineTo(points[i][0], points[i][1]);
    ctx.stroke();
    return half;
  };
  strokeWater(RIVER.points, 62, 62 * 2 + 34, '#e8d6a6');
  strokeWater(CREEK.points, 34, 34 * 2 + 24, '#e8d6a6');
  ctx.fillStyle = '#e8d6a6';
  ctx.beginPath();
  ctx.ellipse(LAKE.cx, LAKE.cy, LAKE.rx + 22, LAKE.ry + 20, 0, 0, Math.PI * 2);
  ctx.fill();
  strokeWater(RIVER.points, 62, 62 * 2, '#3f93b2');
  strokeWater(CREEK.points, 34, 34 * 2, '#3f93b2');
  ctx.fillStyle = '#3f93b2';
  ctx.beginPath();
  ctx.ellipse(LAKE.cx, LAKE.cy, LAKE.rx, LAKE.ry, 0, 0, Math.PI * 2);
  ctx.fill();
  // Lighter deep-centre and highlight strokes.
  ctx.fillStyle = 'rgba(36, 110, 145, 0.55)';
  ctx.beginPath();
  ctx.ellipse(LAKE.cx, LAKE.cy + 14, LAKE.rx * 0.66, LAKE.ry * 0.62, 0, 0, Math.PI * 2);
  ctx.fill();
  strokeWater(RIVER.points, 62, 40, 'rgba(120, 196, 214, 0.45)');
  strokeWater(RIVER.points, 62, 12, 'rgba(214, 244, 248, 0.5)');

  // Roads.
  const roadOrder = [...ROADS].sort((a, b) => b.width - a.width);
  for (const road of roadOrder) {
    strokeWater(road.points, 0, road.width + 12, 'rgba(110, 80, 44, 0.5)');
    strokeWater(road.points, 0, road.width, '#e2c088');
  }
  for (const road of roadOrder) {
    strokeWater(road.points, 0, Math.max(6, road.width * 0.22), 'rgba(255, 240, 204, 0.55)');
  }
  // Village square.
  ctx.fillStyle = 'rgba(226, 192, 136, 0.9)';
  ctx.beginPath();
  ctx.ellipse(VILLAGE_SQUARE.x, VILLAGE_SQUARE.y, VILLAGE_SQUARE.rx, VILLAGE_SQUARE.ry, 0, 0, Math.PI * 2);
  ctx.fill();

  // Northern mountains: rock apron and snowy skyline.
  const rock = ctx.createLinearGradient(0, 0, 0, 340);
  rock.addColorStop(0, '#eef2f8');
  rock.addColorStop(0.32, '#c2c9d8');
  rock.addColorStop(0.72, '#929aad');
  rock.addColorStop(1, '#8c9a84');
  ctx.fillStyle = rock;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(3200, 0);
  for (let x = 3200; x >= 0; x -= 40) ctx.lineTo(x, mountainLine(x) + 44);
  ctx.closePath();
  ctx.fill();
  const shaded = '#6f7a94';
  for (let i = 0; i < 19; i += 1) {
    const x = 60 + i * 174;
    const baseY = mountainLine(Math.min(3200, x)) + 32;
    const h = 160 + ((i * 53) % 90);
    const hw = 128 + ((i * 37) % 40);
    ctx.fillStyle = shaded;
    ctx.beginPath();
    ctx.moveTo(x - hw, baseY);
    ctx.lineTo(x, baseY - h);
    ctx.lineTo(x + hw, baseY);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f7fafd';
    ctx.beginPath();
    ctx.moveTo(x, baseY - h);
    ctx.lineTo(x + hw * 0.3, baseY - h * 0.66);
    ctx.lineTo(x + hw * 0.08, baseY - h * 0.7);
    ctx.lineTo(x - hw * 0.04, baseY - h * 0.56);
    ctx.lineTo(x - hw * 0.24, baseY - h * 0.7);
    ctx.closePath();
    ctx.fill();
  }
  // Snowline highlight at the foot of the peaks.
  ctx.strokeStyle = 'rgba(244, 248, 253, 0.65)';
  ctx.lineWidth = 12;
  ctx.beginPath();
  for (let x = 0; x <= 3200; x += 40) {
    const y = mountainLine(x) + 16;
    if (x === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  // Bridges as dark crossings over the water.
  for (const b of BRIDGES) {
    ctx.fillStyle = '#b5a58a';
    ctx.fillRect(b.x1 - 10, b.y1 - 6, b.x2 - b.x1 + 20, b.y2 - b.y1 + 12);
    ctx.strokeStyle = 'rgba(70, 54, 34, 0.6)';
    ctx.lineWidth = 6;
    if (b.kind === 'stone') {
      ctx.strokeRect(b.x1 - 10, b.y1 - 6, b.x2 - b.x1 + 20, b.y2 - b.y1 + 12);
    }
  }

  // Village buildings: roof-coloured footprints.
  for (const b of BUILDINGS) {
    if (b.style === 'ruin') continue;
    if (b.style === 'lighthouse') {
      ctx.fillStyle = '#f4efe4';
      ctx.strokeStyle = '#c8433a';
      ctx.lineWidth = 12;
      ctx.beginPath();
      ctx.arc(b.x, b.y, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      continue;
    }
    ctx.fillStyle = shadeHexForMap(b.roof);
    roundRect(ctx, b.x - b.w / 2 - 6, b.y - b.footDepth - 14, b.w + 12, b.footDepth + 26, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(64, 42, 24, 0.6)';
    ctx.lineWidth = 5;
    ctx.stroke();
  }
  // Stone bridge built after buildings so it stays crisp on the map.
  return canvas;
}

/** A slightly desaturated roof colour for the map footprints. */
function shadeHexForMap(hex) {
  return hex;
}

/** World → rect mapping helper for both map views. */
function makeProjection(rect) {
  return {
    rect,
    x: (wx) => rect.x + (wx / 3200) * rect.w,
    y: (wy) => rect.y + (wy / 2200) * rect.h,
    s: rect.w / 3200,
  };
}

/** Small pictograms for landmarks, shared by the minimap and the full map. */
function drawMapIcon(ctx, icon, px, py, size, state) {
  const s = size;
  ctx.save();
  ctx.translate(px, py);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  if (icon === 'village') {
    ctx.fillStyle = '#f2e2c2';
    ctx.strokeStyle = '#4a3220';
    ctx.lineWidth = Math.max(1.4, s * 0.14);
    ctx.fillRect(-s * 0.55, -s * 0.3, s * 1.1, s * 0.85);
    ctx.strokeRect(-s * 0.55, -s * 0.3, s * 1.1, s * 0.85);
    ctx.fillStyle = '#b5482f';
    ctx.beginPath();
    ctx.moveTo(-s * 0.85, -s * 0.3);
    ctx.lineTo(0, -s * 1.1);
    ctx.lineTo(s * 0.85, -s * 0.3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (icon === 'windmill') {
    ctx.strokeStyle = '#4a3220';
    ctx.lineWidth = Math.max(1.6, s * 0.18);
    for (let i = 0; i < 4; i += 1) {
      const a = (i * Math.PI) / 2 + 0.5;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * s * 1.15, Math.sin(a) * s * 1.15);
      ctx.stroke();
    }
    ctx.fillStyle = '#f2e2c2';
    ctx.beginPath();
    ctx.moveTo(-s * 0.42, s * 0.95);
    ctx.lineTo(-s * 0.26, -s * 0.25);
    ctx.lineTo(s * 0.26, -s * 0.25);
    ctx.lineTo(s * 0.42, s * 0.95);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffd15c';
    ctx.beginPath();
    ctx.arc(0, 0, s * 0.26, 0, Math.PI * 2);
    ctx.fill();
  } else if (icon === 'lighthouse') {
    const lit = state.quests.lampLit;
    ctx.fillStyle = '#f4efe4';
    ctx.strokeStyle = '#4a3220';
    ctx.lineWidth = Math.max(1.4, s * 0.14);
    ctx.beginPath();
    ctx.moveTo(-s * 0.36, s * 0.95);
    ctx.lineTo(-s * 0.22, -s * 0.5);
    ctx.lineTo(s * 0.22, -s * 0.5);
    ctx.lineTo(s * 0.36, s * 0.95);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#c8433a';
    ctx.fillRect(-s * 0.3, s * 0.15, s * 0.6, s * 0.26);
    ctx.fillStyle = '#ff7a3d';
    ctx.fillRect(-s * 0.3, -s * 0.16, s * 0.6, s * 0.2);
    ctx.fillStyle = lit ? '#ffe27a' : '#9fbac8';
    ctx.beginPath();
    ctx.arc(0, -s * 0.66, s * 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (lit) {
      ctx.strokeStyle = 'rgba(255, 226, 140, 0.9)';
      ctx.lineWidth = Math.max(1.6, s * 0.16);
      ctx.beginPath();
      ctx.moveTo(-s * 0.3, -s * 0.68);
      ctx.lineTo(-s * 1.25, -s * 0.95);
      ctx.moveTo(s * 0.3, -s * 0.68);
      ctx.lineTo(s * 1.25, -s * 0.42);
      ctx.stroke();
    }
  } else if (icon === 'bridge') {
    ctx.strokeStyle = '#4a3220';
    ctx.lineWidth = Math.max(1.8, s * 0.2);
    ctx.beginPath();
    ctx.moveTo(-s * 1.15, s * 0.25);
    ctx.quadraticCurveTo(0, -s * 0.95, s * 1.15, s * 0.25);
    ctx.stroke();
    ctx.strokeStyle = '#f0e2c2';
    ctx.lineWidth = Math.max(1.4, s * 0.16);
    ctx.beginPath();
    ctx.moveTo(-s * 1.15, s * 0.55);
    ctx.lineTo(s * 1.15, s * 0.55);
    ctx.stroke();
  } else if (icon === 'dock') {
    ctx.strokeStyle = '#4a3220';
    ctx.lineWidth = Math.max(1.5, s * 0.16);
    ctx.beginPath();
    ctx.arc(0, -s * 0.35, s * 0.3, 0, Math.PI * 2);
    ctx.moveTo(0, -s * 0.05);
    ctx.lineTo(0, s * 0.9);
    ctx.moveTo(-s * 0.45, s * 0.45);
    ctx.quadraticCurveTo(0, s * 1.1, s * 0.45, s * 0.45);
    ctx.stroke();
  } else if (icon === 'shrine') {
    ctx.fillStyle = '#ff9a4d';
    ctx.strokeStyle = '#4a3220';
    ctx.lineWidth = Math.max(1.4, s * 0.14);
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.95);
    ctx.lineTo(s * 0.7, 0);
    ctx.lineTo(0, s * 0.8);
    ctx.lineTo(-s * 0.7, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (icon === 'mountain') {
    ctx.fillStyle = '#e9eef6';
    ctx.strokeStyle = '#56627c';
    ctx.lineWidth = Math.max(1.2, s * 0.12);
    ctx.beginPath();
    ctx.moveTo(-s, s * 0.7);
    ctx.lineTo(-s * 0.2, -s * 0.75);
    ctx.lineTo(s * 0.25, s * 0.05);
    ctx.lineTo(s * 0.55, -s * 0.4);
    ctx.lineTo(s * 1.05, s * 0.7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

/** Dashed amber route between world-space points, drawn inside a map rect. */
function drawMapRoute(ctx, state, proj, widthScale) {
  if (!state.route || state.route.points.length < 2) return;
  const pts = state.route.points;
  const trace = () => {
    ctx.beginPath();
    ctx.moveTo(proj.x(pts[0].x), proj.y(pts[0].y));
    for (let i = 1; i < pts.length; i += 1) ctx.lineTo(proj.x(pts[i].x), proj.y(pts[i].y));
  };
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  trace();
  ctx.strokeStyle = 'rgba(255, 200, 80, 0.3)';
  ctx.lineWidth = 9 * widthScale;
  ctx.stroke();
  ctx.setLineDash([15 * widthScale, 11 * widthScale]);
  ctx.lineDashOffset = -((state.time * 26) % (26 * widthScale));
  trace();
  ctx.strokeStyle = 'rgba(40, 24, 4, 0.75)';
  ctx.lineWidth = 6 * widthScale;
  ctx.stroke();
  trace();
  ctx.strokeStyle = '#ffd76a';
  ctx.lineWidth = 3 * widthScale;
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

/** The shared marker layer (route, objective, waypoint, shards, vehicles, player arrow). */
function drawMapMarkers(ctx, state, proj, size, forMinimap) {
  const q = state.quests;
  const t = state.time;
  drawMapRoute(ctx, state, proj, size);
  // Uncollected ember shards as tiny cyan diamonds (full map only, so the minimap stays calm).
  if (!forMinimap) {
    for (const shard of state.shardsAll) {
      if (q.shardTaken[shard.id]) continue;
      ctx.fillStyle = 'rgba(127, 231, 255, 0.95)';
      ctx.strokeStyle = 'rgba(10, 50, 70, 0.9)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(proj.x(shard.x), proj.y(shard.y) - 5);
      ctx.lineTo(proj.x(shard.x) + 4, proj.y(shard.y));
      ctx.lineTo(proj.x(shard.x), proj.y(shard.y) + 5);
      ctx.lineTo(proj.x(shard.x) - 4, proj.y(shard.y));
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }
  // Waypoint.
  if (state.waypoint) {
    const wx = proj.x(state.waypoint.x);
    const wy = proj.y(state.waypoint.y);
    ctx.save();
    ctx.translate(wx, wy);
    ctx.fillStyle = '#ff8a5c';
    ctx.strokeStyle = 'rgba(60, 24, 10, 0.9)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, -9 * size);
    ctx.lineTo(7 * size, 6 * size);
    ctx.lineTo(-7 * size, 6 * size);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fff3e0';
    ctx.beginPath();
    ctx.arc(0, -9 * size, 2.6 * size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  // Vehicles.
  const boat = state.vehicles.boat;
  ctx.save();
  ctx.translate(proj.x(boat.x), proj.y(boat.y));
  ctx.rotate(boat.facing);
  ctx.fillStyle = '#f4e2b8';
  ctx.strokeStyle = '#3c2a16';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(10 * size, 0);
  ctx.quadraticCurveTo(0, -6 * size, -9 * size, -4 * size);
  ctx.lineTo(-9 * size, 4 * size);
  ctx.quadraticCurveTo(0, 6 * size, 10 * size, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  const cart = state.vehicles.cart;
  ctx.fillStyle = '#d9b070';
  ctx.strokeStyle = '#3c2a16';
  ctx.lineWidth = 1.4;
  ctx.fillRect(proj.x(cart.x) - 5 * size, proj.y(cart.y) - 4 * size, 10 * size, 8 * size);
  ctx.strokeRect(proj.x(cart.x) - 5 * size, proj.y(cart.y) - 4 * size, 10 * size, 8 * size);
  // Objective marker.
  if (state.objective) {
    const o = state.objective;
    const pulse = 0.5 + 0.5 * Math.sin(t * 4);
    const ox = proj.x(o.x);
    const oy = proj.y(o.y);
    ctx.save();
    ctx.strokeStyle = `rgba(255, 209, 92, ${0.5 + pulse * 0.45})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(ox, oy, (10 + pulse * 5) * size, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffd15c';
    ctx.strokeStyle = 'rgba(64, 38, 6, 0.95)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(ox, oy - 9 * size);
    ctx.lineTo(ox + 8 * size, oy);
    ctx.lineTo(ox, oy + 9 * size);
    ctx.lineTo(ox - 8 * size, oy);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#3b2606';
    ctx.font = `800 ${Math.round(11 * size)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('!', ox, oy + 1);
    ctx.restore();
  }
  // Player arrow (heading from the vehicle while riding).
  const entity = state.activeVehicle ?? state.player;
  const px = proj.x(entity.x);
  const py = proj.y(entity.y);
  ctx.save();
  ctx.translate(px, py);
  ctx.fillStyle = 'rgba(18, 24, 40, 0.85)';
  ctx.beginPath();
  ctx.arc(0, 0, 9 * size, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.rotate(entity.facing + Math.PI / 2);
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#172033';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(0, -8.5 * size);
  ctx.lineTo(6 * size, 6.5 * size);
  ctx.lineTo(0, 3.2 * size);
  ctx.lineTo(-6 * size, 6.5 * size);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

/** The corner minimap with its header, map crop, icons, route and player arrow. */
export function drawMinimap(ctx, state, x, y, w) {
  const h = w * (2200 / 3200) + 30;
  const mapRect = { x: x + 9, y: y + 27, w: w - 18, h: (w - 18) * (2200 / 3200) };
  ctx.save();
  // Panel.
  ctx.shadowColor = 'rgba(4, 8, 18, 0.5)';
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = 5;
  ctx.fillStyle = COLORS.panel;
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.lineWidth = 1.6;
  roundRect(ctx, x, y, w, h, 12);
  ctx.stroke();
  // Header.
  ctx.fillStyle = COLORS.gold;
  ctx.font = '800 12px Georgia, "Times New Roman", serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('VALE MAP', x + 13, y + 15);
  ctx.fillStyle = 'rgba(253, 246, 230, 0.72)';
  ctx.font = '600 11px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('M  full map', x + w - 13, y + 15);

  // Map image inside a rounded clip.
  ctx.save();
  roundRect(ctx, mapRect.x, mapRect.y, mapRect.w, mapRect.h, 7);
  ctx.clip();
  ctx.drawImage(state.mapBase, 0, 0, BASE_W, BASE_H, mapRect.x, mapRect.y, mapRect.w, mapRect.h);
  // Gentle dark overlay so markers pop.
  ctx.fillStyle = 'rgba(10, 16, 28, 0.08)';
  ctx.fillRect(mapRect.x, mapRect.y, mapRect.w, mapRect.h);
  const proj = makeProjection(mapRect);
  for (const lm of LANDMARKS) {
    if (lm.icon === 'water' || lm.icon === 'mountain') continue;
    drawMapIcon(ctx, lm.icon, proj.x(lm.x), proj.y(lm.y), 5.2, state);
  }
  drawMapMarkers(ctx, state, proj, 0.42, true);
  ctx.restore();
  ctx.strokeStyle = 'rgba(255, 226, 166, 0.3)';
  ctx.lineWidth = 1.4;
  roundRect(ctx, mapRect.x, mapRect.y, mapRect.w, mapRect.h, 7);
  ctx.stroke();
  // Compass N and current hour.
  ctx.fillStyle = '#fff3d8';
  ctx.font = '800 11px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('N', mapRect.x + mapRect.w - 10, mapRect.y + 13);
  ctx.beginPath();
  ctx.moveTo(mapRect.x + mapRect.w - 15, mapRect.y + 6);
  ctx.lineTo(mapRect.x + mapRect.w - 9, mapRect.y + 18);
  ctx.lineTo(mapRect.x + mapRect.w - 21, mapRect.y + 18);
  ctx.closePath();
  ctx.fill();
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(253, 246, 230, 0.95)';
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.fillText(`${formatClock(state.clock)} · ${state.lighting ? state.lighting.label : 'Day'}`, mapRect.x + 10, mapRect.y + mapRect.h - 11);
  ctx.restore();
  return h;
}

/** A compass rose and a 200 m scale bar for the full map corners. */
function drawMapDecorations(ctx, state, mapRect, proj) {
  // Compass rose, top-right.
  const cx = mapRect.x + mapRect.w - 54;
  const cy = mapRect.y + 56;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = 'rgba(18, 26, 42, 0.72)';
  ctx.beginPath();
  ctx.arc(0, 0, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 226, 166, 0.7)';
  ctx.lineWidth = 1.8;
  ctx.stroke();
  for (let i = 0; i < 8; i += 1) {
    const a = (i * Math.PI) / 4 - Math.PI / 2;
    const len = i % 2 === 0 ? 24 : 13;
    ctx.strokeStyle = i === 0 ? '#ffd479' : 'rgba(253, 246, 230, 0.75)';
    ctx.lineWidth = i === 0 ? 3 : 1.6;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 4, Math.sin(a) * 4);
    ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len);
    ctx.stroke();
  }
  ctx.fillStyle = '#ffd479';
  ctx.beginPath();
  ctx.arc(0, 0, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff3d8';
  ctx.font = '800 13px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('N', 0, -38);
  ctx.restore();

  // Scale bar, bottom-left.
  const barX = mapRect.x + 26;
  const barY = mapRect.y + mapRect.h - 22;
  const barW = 200 / 0.25 * proj.s; // 200 m in world px, converted to map px
  ctx.save();
  ctx.fillStyle = 'rgba(18, 26, 42, 0.72)';
  roundRect(ctx, barX - 10, barY - 20, barW + 44, 34, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(253, 246, 230, 0.85)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(barX, barY);
  ctx.lineTo(barX + barW, barY);
  ctx.moveTo(barX, barY - 6);
  ctx.lineTo(barX, barY + 5);
  ctx.moveTo(barX + barW, barY - 6);
  ctx.lineTo(barX + barW, barY + 5);
  ctx.stroke();
  ctx.fillStyle = '#fdf6e6';
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('200 m', barX + barW + 9, barY - 1);
  ctx.restore();

  // Hour dial, bottom-right.
  ctx.save();
  const hx = mapRect.x + mapRect.w - 150;
  const hy = mapRect.y + mapRect.h - 26;
  ctx.fillStyle = 'rgba(18, 26, 42, 0.78)';
  roundRect(ctx, hx, hy - 15, 136, 30, 15);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 226, 166, 0.5)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = '#ffd479';
  ctx.beginPath();
  ctx.arc(hx + 18, hy, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fdf6e6';
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${formatClock(state.clock)} · ${state.lighting ? state.lighting.label : 'Day'}`, hx + 31, hy + 1);
  ctx.restore();
}

/**
 * Geometry of the Traveller's Map overlay for a view of size `view`: the outer panel and the map
 * image rect inside it. Shared by drawFullMap and by main.js so map clicks convert to world points.
 */
export function fullMapRect(view) {
  const { w, h } = view;
  const pw = Math.min(1100, w - 80);
  const ph = Math.min(776, h - 24);
  const px = Math.round((w - pw) / 2);
  const py = Math.round((h - ph) / 2);
  const mapW = Math.min(pw - 68, Math.floor((ph - 108) / (2200 / 3200)));
  const mapH = Math.round(mapW * (2200 / 3200));
  const mapX = Math.round(px + (pw - mapW) / 2);
  const mapY = py + 50;
  return { panel: { x: px, y: py, w: pw, h: ph }, x: mapX, y: mapY, w: mapW, h: mapH, px, py, pw, ph };
}

/** The full-screen Traveller's Map overlay opened with M. */
export function drawFullMap(ctx, state) {
  const { w, h } = state.view;
  // Dim the world behind the panel.
  ctx.save();
  ctx.fillStyle = 'rgba(7, 11, 22, 0.74)';
  ctx.fillRect(0, 0, w, h);
  const fm = fullMapRect(state.view);
  const { px, py, pw, ph } = fm;
  const mapRect = { x: fm.x, y: fm.y, w: fm.w, h: fm.h };
  // Panel.
  ctx.shadowColor = 'rgba(0, 0, 0, 0.6)';
  ctx.shadowBlur = 30;
  ctx.shadowOffsetY = 10;
  ctx.fillStyle = 'rgba(19, 25, 41, 0.96)';
  roundRect(ctx, px, py, pw, ph, 18);
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = 'rgba(255, 214, 140, 0.6)';
  ctx.lineWidth = 2;
  roundRect(ctx, px, py, pw, ph, 18);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 214, 140, 0.2)';
  ctx.lineWidth = 1;
  roundRect(ctx, px + 7, py + 7, pw - 14, ph - 14, 13);
  ctx.stroke();

  // Title row.
  ctx.fillStyle = COLORS.gold;
  ctx.font = 'italic 800 27px Georgia, "Times New Roman", serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('Emberfall Vale — Traveller\'s Map', px + 34, py + 31);
  ctx.fillStyle = 'rgba(253, 246, 230, 0.72)';
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('M / Esc closes  ·  Click the map to set a waypoint', px + pw - 34, py + 32);

  // Map base.
  ctx.save();
  roundRect(ctx, mapRect.x, mapRect.y, mapRect.w, mapRect.h, 10);
  ctx.clip();
  ctx.drawImage(state.mapBase, 0, 0, BASE_W, BASE_H, mapRect.x, mapRect.y, mapRect.w, mapRect.h);
  const proj = makeProjection(mapRect);
  // Map grid: five columns A-E and four rows 1-4.
  ctx.strokeStyle = 'rgba(20, 30, 48, 0.14)';
  ctx.lineWidth = 1.2;
  for (let i = 1; i < 5; i += 1) {
    ctx.beginPath();
    ctx.moveTo(mapRect.x + (i * mapRect.w) / 5, mapRect.y);
    ctx.lineTo(mapRect.x + (i * mapRect.w) / 5, mapRect.y + mapRect.h);
    ctx.stroke();
  }
  for (let i = 1; i < 4; i += 1) {
    ctx.beginPath();
    ctx.moveTo(mapRect.x, mapRect.y + (i * mapRect.h) / 4);
    ctx.lineTo(mapRect.x + mapRect.w, mapRect.y + (i * mapRect.h) / 4);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(24, 34, 52, 0.6)';
  ctx.font = '800 13px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  for (let i = 0; i < 5; i += 1) ctx.fillText(String.fromCharCode(65 + i), mapRect.x + ((i + 0.5) * mapRect.w) / 5, mapRect.y + 6);
  ctx.textAlign = 'left';
  for (let i = 0; i < 4; i += 1) ctx.fillText(String(i + 1), mapRect.x + 8, mapRect.y + (i + 0.34) * (mapRect.h / 4));

  // Landmark icons.
  for (const lm of LANDMARKS) {
    if (lm.icon === 'water' || lm.icon === 'mountain') continue;
    drawMapIcon(ctx, lm.icon, proj.x(lm.x), proj.y(lm.y), 11, state);
  }
  // Place names with a dark halo so they read over any terrain.
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const label of MAP_LABELS) {
    const lx = proj.x(label.x);
    const ly = proj.y(label.y);
    const overWater = label.text === 'Mirror Lake' || label.text === 'Emberflow River';
    const inSnow = label.text === 'Frostspine Peaks';
    const size = label.text === 'Emberfall Village' ? 18 : 15;
    ctx.font = `italic 800 ${size}px Georgia, "Times New Roman", serif`;
    ctx.lineWidth = 4.5;
    ctx.strokeStyle = 'rgba(16, 22, 36, 0.78)';
    ctx.strokeText(label.text, lx, ly);
    ctx.fillStyle = inSnow ? '#f2f7ff' : overWater ? '#e2f7fb' : '#fff1d2';
    ctx.fillText(label.text, lx, ly);
  }
  // Small route names beside the two roads that leave the village.
  ctx.font = 'italic 700 12px Georgia, serif';
  for (const [text, wx, wy] of [['Windmill Road', 2020, 830], ['Beacon Road', 2250, 1290], ['Creek Lane', 900, 1585], ['Dock Path', 1815, 1370], ['Village Road', 1120, 1180]]) {
    const lx = proj.x(wx);
    const ly = proj.y(wy);
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = 'rgba(30, 26, 20, 0.72)';
    ctx.strokeText(text, lx, ly);
    ctx.fillStyle = '#ffe9bd';
    ctx.fillText(text, lx, ly);
  }
  // Markers on top.
  drawMapMarkers(ctx, state, proj, 1.05, false);
  drawMapDecorations(ctx, state, mapRect, proj);
  ctx.restore();
  ctx.strokeStyle = 'rgba(255, 226, 166, 0.55)';
  ctx.lineWidth = 2;
  roundRect(ctx, mapRect.x, mapRect.y, mapRect.w, mapRect.h, 10);
  ctx.stroke();

  // Legend row under the map.
  const q = state.quests;
  const legendY = mapRect.y + mapRect.h + 17;
  const legend = [
    ['#ffd15c', '!', 'Objective'], ['#ffd76a', '', 'Route'], ['#ff8a5c', '', 'Waypoint'], ['#7fe7ff', '', 'Shard'],
    ['#f4e2b8', '', 'Boat'], ['#d9b070', '', 'Cart'], ['#ffffff', '', 'You'],
  ];
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  let lx = mapRect.x + 12;
  for (const [color, glyph, text] of legend) {
    if (glyph === '!') {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(lx + 7, legendY - 8);
      ctx.lineTo(lx + 14, legendY);
      ctx.lineTo(lx + 7, legendY + 8);
      ctx.lineTo(lx, legendY);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#3b2606';
      ctx.font = '800 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('!', lx + 7, legendY + 1);
      ctx.textAlign = 'left';
    } else if (text === 'Route') {
      ctx.strokeStyle = color;
      ctx.lineWidth = 3;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(lx, legendY);
      ctx.lineTo(lx + 16, legendY);
      ctx.stroke();
      ctx.setLineDash([]);
    } else {
      ctx.fillStyle = color;
      ctx.beginPath();
      if (text === 'Waypoint') {
        ctx.moveTo(lx + 8, legendY - 7);
        ctx.lineTo(lx + 15, legendY + 6);
        ctx.lineTo(lx + 1, legendY + 6);
        ctx.closePath();
      } else if (text === 'Shard') {
        ctx.moveTo(lx + 8, legendY - 8);
        ctx.lineTo(lx + 14, legendY);
        ctx.lineTo(lx + 8, legendY + 8);
        ctx.lineTo(lx + 2, legendY);
        ctx.closePath();
      } else {
        ctx.arc(lx + 8, legendY, 6, 0, Math.PI * 2);
      }
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(253, 246, 230, 0.88)';
    ctx.font = '600 12.5px system-ui, sans-serif';
    ctx.fillText(text, lx + 22, legendY + 1);
    lx += 22 + ctx.measureText(text).width + 15;
  }
  // Right side of legend row: quest objective and shard tally.
  ctx.textAlign = 'right';
  ctx.fillStyle = COLORS.gold;
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.fillText(`Objective: ${state.objective ? state.objective.label : '—'} · ${state.objective ? formatDistance(Math.hypot(state.objective.x - state.player.x, state.objective.y - state.player.y)) : ''}`, mapRect.x + mapRect.w - 8, legendY + 1);

  // Bottom hint bar inside the panel.
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(253, 246, 230, 0.62)';
  ctx.font = '600 12px system-ui, sans-serif';
  const shardLine = `Ember shards ${q.shards} / ${state.shardsAll.length}   ·   Quest ${Math.min(3, q.chapter || Math.min(3, q.stage + 1))} of 3   ·   ${q.bridgeRepaired ? 'Ember Bridge repaired' : 'Ember Bridge broken'}   ·   ${q.lampLit ? 'Beacon lit' : 'Beacon dark'}`;
  ctx.fillText(shardLine, px + 36, py + ph - 12);
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(255, 214, 140, 0.85)';
  ctx.font = 'italic 700 13px Georgia, serif';
  ctx.fillText('"Every lane, creek and beacon of the vale, as the couriers drew it."', px + pw - 36, py + ph - 12);
  ctx.restore();
}
