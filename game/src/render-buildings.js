// render-buildings.js — everything that stands on the land: pines and oaks, gabled cottages, the
// timbered Elder Hall, Windmill Hill, the striped Old Ember Lighthouse, Ember Shrine, the village
// well, market stalls, lamps, signposts, fences, dock and campfire. Also builds the static item
// list that render-world.js merges with actors and y-sorts.

import { PROPS, BRIDGES } from './world-data.js';
import { drawPill, drawShadow, roundRect } from './render-actors.js';
import { shade } from './render-terrain.js';

/** How strongly windows and lamps glow at the current hour (0 by day, 1 at dusk/night). */
export function lampGlow(state) {
  const L = state.lighting;
  if (!L) return 0;
  return Math.min(1, (L.dusk ?? 0) * 0.75 + (L.night ?? 0) * 2.2 + (L.warm ?? 0) * 0.35);
}

/** Lantern position at the top of the lighthouse tower. */
export function lighthouseLantern(b) {
  return { x: b.x, y: b.y - b.wallH - 28 };
}

function line(ctx, x1, y1, x2, y2) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

// ---- trees -----------------------------------------------------------------------------------

const PINE_GREENS = ['#2f6b45', '#35744b', '#2a6040', '#3c7a50'];

/** A pine or oak with a ground shadow and a gentle wind sway (stronger toward the crown). */
export function drawTree(ctx, tree, state) {
  const t = state.time;
  const { x, y, h } = tree;
  const sway = Math.sin(t * 1.05 + tree.phase) * 2.0 * tree.sway;
  drawShadow(ctx, x + 4, y + 2, h * 0.3, h * 0.115, 0.22);
  ctx.fillStyle = '#6b4a2c';
  ctx.fillRect(x - 3.6, y - h * 0.2, 7.2, h * 0.2);
  ctx.fillStyle = 'rgba(40, 26, 12, 0.35)';
  ctx.fillRect(x + 0.6, y - h * 0.2, 3, h * 0.2);
  if (tree.kind === 'pine') {
    const base = PINE_GREENS[tree.tint % PINE_GREENS.length];
    for (let i = 0; i < 4; i += 1) {
      const drift = sway * (0.35 + i * 0.24);
      const bottom = y - h * 0.11 - i * h * 0.185;
      const tierH = h * (0.4 - i * 0.03);
      const halfW = h * 0.3 * (1 - i * 0.2);
      const cx = x + drift;
      ctx.fillStyle = i === 0 ? shade(base, -0.1) : base;
      ctx.beginPath();
      ctx.moveTo(cx - halfW, bottom);
      ctx.lineTo(cx, bottom - tierH);
      ctx.lineTo(cx + halfW, bottom);
      ctx.closePath();
      ctx.fill();
      // Shaded right half gives each tier volume.
      ctx.fillStyle = 'rgba(10, 34, 22, 0.2)';
      ctx.beginPath();
      ctx.moveTo(cx, bottom - tierH);
      ctx.lineTo(cx + halfW, bottom);
      ctx.lineTo(cx + halfW * 0.12, bottom);
      ctx.closePath();
      ctx.fill();
      // Lit left edge.
      ctx.strokeStyle = 'rgba(160, 208, 140, 0.3)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(cx - halfW + 1.5, bottom - 1);
      ctx.lineTo(cx - 0.5, bottom - tierH + 2);
      ctx.stroke();
    }
  } else {
    const base = tree.tint % 2 === 0 ? '#4f8f46' : '#5b9a48';
    const blobs = [
      [-h * 0.15, -h * 0.56, h * 0.3, shade(base, -0.16)],
      [h * 0.16, -h * 0.58, h * 0.29, shade(base, -0.08)],
      [0, -h * 0.78, h * 0.34, base],
      [-h * 0.09, -h * 0.86, h * 0.19, shade(base, 0.16)],
    ];
    for (const [bx, by, br, color] of blobs) {
      const drift = sway * (0.5 + Math.abs(by) / h);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x + bx + drift, y + by, br, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255, 246, 190, 0.14)';
    ctx.beginPath();
    ctx.arc(x - h * 0.12 + sway, y - h * 0.88, h * 0.12, 0, Math.PI * 2);
    ctx.fill();
  }
}

// ---- houses ----------------------------------------------------------------------------------

function drawWindow(ctx, wx, wy, size, glow, shutterColor) {
  ctx.fillStyle = 'rgba(60, 44, 28, 0.85)';
  ctx.fillRect(wx - size / 2 - 2, wy - size / 2 - 2, size + 4, size + 4);
  ctx.fillStyle = glow > 0.25 ? `rgb(${Math.round(255)}, ${Math.round(205 + 20 * glow)}, ${Math.round(120 + 50 * glow)})` : '#9fbac8';
  ctx.fillRect(wx - size / 2, wy - size / 2, size, size);
  if (glow > 0.25) {
    const g = ctx.createRadialGradient(wx, wy, 1, wx, wy, 30);
    g.addColorStop(0, `rgba(255, 214, 130, ${0.42 * glow})`);
    g.addColorStop(1, 'rgba(255, 214, 130, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(wx, wy, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd98a';
    ctx.fillRect(wx - size / 2, wy - size / 2, size, size);
  }
  ctx.strokeStyle = '#6b4a2c';
  ctx.lineWidth = 1.6;
  line(ctx, wx, wy - size / 2, wx, wy + size / 2);
  line(ctx, wx - size / 2, wy, wx + size / 2, wy);
  // Shutters.
  ctx.fillStyle = shutterColor;
  ctx.fillRect(wx - size / 2 - 6, wy - size / 2, 4, size);
  ctx.fillRect(wx + size / 2 + 2, wy - size / 2, 4, size);
  // Sill.
  ctx.fillStyle = '#e8dcc0';
  ctx.fillRect(wx - size / 2 - 5, wy + size / 2 + 2, size + 10, 3.5);
}

function drawChimneySmoke(ctx, cx, top, t, phase) {
  for (let i = 0; i < 3; i += 1) {
    const k = ((t * 0.32 + i / 3 + phase) % 1 + 1) % 1;
    const px = cx + Math.sin(k * 5 + phase * 9) * 9 + k * 10;
    const py = top - k * 46;
    const r = 5 + k * 12;
    ctx.fillStyle = `rgba(240, 240, 238, ${((1 - k) * 0.42).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** A gabled cottage with side wall, timber frame, glowing windows, door, roof, chimney and smoke. */
function drawGableHouse(ctx, b, state) {
  const { x, y, w, wallH, roofH } = b;
  const glow = lampGlow(state);
  const depth = 18;
  const lift = 11;
  const eaveY = y - wallH;
  const over = 11;
  const apexY = eaveY - roofH * 1.18;
  const phase = (x * 0.013) % 1;
  drawShadow(ctx, x - w * 0.06, y + 5, w * 0.6, 15, 0.27);

  // Chimney smoke behind the roof line.
  const chX = x + w * 0.2;
  const chTop = eaveY - roofH * 0.72;
  if (b.chimney) drawChimneySmoke(ctx, chX, chTop - 14, state.time, phase);

  // Right side wall (depth face).
  ctx.fillStyle = shade(b.wall, -0.22);
  ctx.beginPath();
  ctx.moveTo(x + w / 2, y);
  ctx.lineTo(x + w / 2 + depth, y - lift);
  ctx.lineTo(x + w / 2 + depth, eaveY - lift);
  ctx.lineTo(x + w / 2, eaveY);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(70, 52, 34, 0.55)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Front wall.
  const wg = ctx.createLinearGradient(0, eaveY, 0, y);
  wg.addColorStop(0, shade(b.wall, 0.14));
  wg.addColorStop(0.7, b.wall);
  wg.addColorStop(1, shade(b.wall, -0.16));
  ctx.fillStyle = wg;
  ctx.fillRect(x - w / 2, eaveY, w, wallH);
  ctx.strokeStyle = 'rgba(72, 54, 36, 0.62)';
  ctx.lineWidth = 1.8;
  ctx.strokeRect(x - w / 2, eaveY, w, wallH);

  // Stone footing.
  ctx.fillStyle = '#9d8c70';
  ctx.fillRect(x - w / 2 - 3, y - 7, w + 6, 9);
  ctx.strokeStyle = 'rgba(60, 46, 30, 0.4)';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(x - w / 2 - 3, y - 7, w + 6, 9);

  // Timber frame.
  ctx.strokeStyle = 'rgba(104, 74, 42, 0.52)';
  ctx.lineWidth = 2.4;
  line(ctx, x - w / 2 + 5, eaveY + 2, x - w / 2 + 5, y - 7);
  line(ctx, x + w / 2 - 5, eaveY + 2, x + w / 5 - 5, y - 7);
  line(ctx, x - w / 2, eaveY + wallH * 0.5, x + w / 2, eaveY + wallH * 0.5);

  // Door and windows.
  const doorLeft = ((b.id.charCodeAt(0) + b.id.length) % 2) === 0;
  const doorX = x + (doorLeft ? -w * 0.24 : w * 0.24);
  const winSize = Math.min(18, wallH * 0.38);
  const winY = eaveY + wallH * 0.42;
  const winSlots = doorLeft ? [x + w * 0.03, x + w * 0.31] : [x - w * 0.31, x - w * 0.03];
  for (const slot of winSlots) drawWindow(ctx, slot, winY, winSize, glow, shade(b.roof, -0.12));
  ctx.fillStyle = b.door;
  roundRect(ctx, doorX - 10.5, y - 32, 21, 32, 9);
  ctx.fill();
  ctx.strokeStyle = 'rgba(52, 34, 18, 0.8)';
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.fillStyle = '#ffd479';
  ctx.beginPath();
  ctx.arc(doorX + 5, y - 15, 1.9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#b9ab92';
  ctx.fillRect(doorX - 14, y - 3, 28, 5);

  // Right side of the roof, then the front slope.
  ctx.fillStyle = shade(b.roof, -0.26);
  ctx.beginPath();
  ctx.moveTo(x, apexY);
  ctx.lineTo(x + depth, apexY - lift);
  ctx.lineTo(x + w / 2 + over + depth, eaveY + 3 - lift);
  ctx.lineTo(x + w / 2 + over, eaveY + 3);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(56, 34, 20, 0.6)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  const rg = ctx.createLinearGradient(0, apexY, 0, eaveY + 4);
  rg.addColorStop(0, shade(b.roof, 0.26));
  rg.addColorStop(1, b.roof);
  ctx.fillStyle = rg;
  ctx.beginPath();
  ctx.moveTo(x - w / 2 - over, eaveY + 3);
  ctx.lineTo(x, apexY);
  ctx.lineTo(x + w / 2 + over, eaveY + 3);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(56, 34, 20, 0.65)';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Shingle courses.
  ctx.strokeStyle = 'rgba(40, 22, 12, 0.22)';
  ctx.lineWidth = 1.6;
  for (const f of [0.36, 0.68]) {
    const yy = apexY + (eaveY - apexY) * f;
    const hw = (w / 2 + over) * f;
    line(ctx, x - hw + 3, yy, x + hw - 3, yy);
  }
  // Sunlit left slope.
  ctx.strokeStyle = 'rgba(255, 244, 220, 0.28)';
  ctx.lineWidth = 1.8;
  line(ctx, x - w / 2 - over + 2, eaveY + 1, x - 1, apexY + 1);
  // Eave board.
  ctx.fillStyle = 'rgba(50, 30, 16, 0.55)';
  ctx.fillRect(x - w / 2 - over, eaveY + 2, w + over * 2, 3.4);

  if (b.chimney) {
    ctx.fillStyle = '#8a6c58';
    ctx.fillRect(chX - 6, chTop, 12, 28);
    ctx.strokeStyle = 'rgba(50, 34, 22, 0.6)';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(chX - 6, chTop, 12, 28);
    ctx.fillStyle = '#6f5544';
    ctx.fillRect(chX - 8, chTop - 4, 16, 5);
  }
}

/** The larger timbered hall (Elder Hall and the Wayfarer Inn): a long ridge roof with a dormer. */
function drawHall(ctx, b, state) {
  const { x, y, w, wallH, roofH } = b;
  const glow = lampGlow(state);
  const depth = 20;
  const lift = 12;
  const eaveY = y - wallH;
  const over = 13;
  const inset = 24;
  const ridgeY = eaveY - roofH * 1.05;
  const phase = (x * 0.017) % 1;
  drawShadow(ctx, x - w * 0.05, y + 6, w * 0.62, 17, 0.28);
  const chX = x + w * 0.26;
  const chTop = ridgeY + 6;
  if (b.chimney) drawChimneySmoke(ctx, chX, chTop - 20, state.time, phase);

  // Side wall and side roof.
  ctx.fillStyle = shade(b.wall, -0.22);
  ctx.beginPath();
  ctx.moveTo(x + w / 2, y);
  ctx.lineTo(x + w / 2 + depth, y - lift);
  ctx.lineTo(x + w / 2 + depth, eaveY - lift);
  ctx.lineTo(x + w / 2, eaveY);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(70, 52, 34, 0.55)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fillStyle = shade(b.roof, -0.26);
  ctx.beginPath();
  ctx.moveTo(x + w / 2 - inset, ridgeY);
  ctx.lineTo(x + w / 2 - inset + depth, ridgeY - lift);
  ctx.lineTo(x + w / 2 + over + depth, eaveY + 3 - lift);
  ctx.lineTo(x + w / 2 + over, eaveY + 3);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Front wall.
  const wg = ctx.createLinearGradient(0, eaveY, 0, y);
  wg.addColorStop(0, shade(b.wall, 0.14));
  wg.addColorStop(0.7, b.wall);
  wg.addColorStop(1, shade(b.wall, -0.16));
  ctx.fillStyle = wg;
  ctx.fillRect(x - w / 2, eaveY, w, wallH);
  ctx.strokeStyle = 'rgba(72, 54, 36, 0.62)';
  ctx.lineWidth = 1.9;
  ctx.strokeRect(x - w / 2, eaveY, w, wallH);
  ctx.fillStyle = '#9d8c70';
  ctx.fillRect(x - w / 2 - 3, y - 7, w + 6, 9);
  // Timber frame: braces and posts.
  ctx.strokeStyle = 'rgba(104, 74, 42, 0.55)';
  ctx.lineWidth = 2.8;
  line(ctx, x - w / 2 + 6, eaveY + 2, x - w / 2 + 6, y - 7);
  line(ctx, x + w / 2 - 6, eaveY + 2, x + w / 2 - 6, y - 7);
  line(ctx, x - w * 0.16, eaveY + 2, x - w * 0.16, y - 7);
  line(ctx, x + w * 0.16, eaveY + 2, x + w * 0.16, y - 7);
  line(ctx, x - w / 2, eaveY + wallH * 0.52, x + w / 2, eaveY + wallH * 0.52);
  line(ctx, x - w / 2 + 6, y - 8, x - w * 0.16, eaveY + wallH * 0.52 + 2);
  line(ctx, x + w / 2 - 6, y - 8, x + w * 0.16, eaveY + wallH * 0.52 + 2);

  // Grand door in the centre with two windows either side.
  const doorW = 26;
  const doorH = 36;
  ctx.fillStyle = b.door;
  roundRect(ctx, x - doorW / 2, y - doorH, doorW, doorH, 11);
  ctx.fill();
  ctx.strokeStyle = 'rgba(52, 34, 18, 0.85)';
  ctx.lineWidth = 2.2;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 220, 160, 0.25)';
  ctx.lineWidth = 1.4;
  line(ctx, x, y - doorH + 8, x, y - 2);
  ctx.fillStyle = '#ffd479';
  ctx.beginPath();
  ctx.arc(x - 6, y - 17, 2, 0, Math.PI * 2);
  ctx.arc(x + 6, y - 17, 2, 0, Math.PI * 2);
  ctx.fill();
  // Door lanterns.
  for (const lx of [x - doorW / 2 - 9, x + doorW / 2 + 9]) {
    ctx.fillStyle = '#ffd27a';
    ctx.beginPath();
    ctx.arc(lx, y - doorH + 4, 3.4, 0, Math.PI * 2);
    ctx.fill();
    if (glow > 0.2) {
      const g = ctx.createRadialGradient(lx, y - doorH + 4, 1, lx, y - doorH + 4, 24);
      g.addColorStop(0, `rgba(255, 210, 120, ${0.5 * glow})`);
      g.addColorStop(1, 'rgba(255, 210, 120, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(lx, y - doorH + 4, 24, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const winY = eaveY + wallH * 0.42;
  for (const wx of [x - w * 0.34, x + w * 0.34]) drawWindow(ctx, wx, winY, 18, glow, shade(b.roof, -0.12));
  // Upper pair on the wall's second storey line (small).
  for (const wx of [x - w * 0.3, x + w * 0.3]) drawWindow(ctx, wx, eaveY + wallH * 0.2, 11, glow, shade(b.roof, -0.12));

  // Front roof slope.
  const rg = ctx.createLinearGradient(0, ridgeY, 0, eaveY + 6);
  rg.addColorStop(0, shade(b.roof, 0.26));
  rg.addColorStop(1, b.roof);
  ctx.fillStyle = rg;
  ctx.beginPath();
  ctx.moveTo(x - w / 2 - over, eaveY + 4);
  ctx.lineTo(x - w / 2 + inset, ridgeY);
  ctx.lineTo(x + w / 2 - inset, ridgeY);
  ctx.lineTo(x + w / 2 + over, eaveY + 4);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(56, 34, 20, 0.66)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(40, 22, 12, 0.24)';
  ctx.lineWidth = 1.6;
  for (const f of [0.34, 0.68]) {
    const yy = ridgeY + (eaveY - ridgeY) * f;
    const hw = (w / 2 - inset) + (inset + over) * f;
    line(ctx, x - hw + 3, yy, x + hw - 3, yy);
  }
  // Ridge cap.
  ctx.strokeStyle = shade(b.roof, -0.3);
  ctx.lineWidth = 5;
  line(ctx, x - w / 2 + inset, ridgeY, x + w / 2 - inset, ridgeY);
  // Dormer with a glowing window.
  ctx.fillStyle = shade(b.roof, 0.1);
  ctx.beginPath();
  ctx.moveTo(x - 20, ridgeY + 22);
  ctx.lineTo(x, ridgeY - 8);
  ctx.lineTo(x + 20, ridgeY + 22);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(56, 34, 20, 0.6)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fillStyle = glow > 0.25 ? '#ffd98a' : '#9fbac8';
  ctx.fillRect(x - 7, ridgeY + 6, 14, 11);
  ctx.strokeStyle = '#6b4a2c';
  ctx.lineWidth = 1.4;
  ctx.strokeRect(x - 7, ridgeY + 6, 14, 11);
  // Eave board.
  ctx.fillStyle = 'rgba(50, 30, 16, 0.55)';
  ctx.fillRect(x - w / 2 - over, eaveY + 3, w + over * 2, 3.6);

  if (b.chimney) {
    ctx.fillStyle = '#8a6c58';
    ctx.fillRect(chX - 7, chTop, 14, 30);
    ctx.strokeStyle = 'rgba(50, 34, 22, 0.6)';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(chX - 7, chTop, 14, 30);
    ctx.fillStyle = '#6f5544';
    ctx.fillRect(chX - 9, chTop - 4, 18, 5);
  }
  // Hanging tavern/hall sign on a bracket.
  const sgX = x + w / 2 + 12;
  ctx.strokeStyle = '#6b4a2c';
  ctx.lineWidth = 3;
  line(ctx, sgX - 12, eaveY + 14, sgX + 10, eaveY + 14);
  ctx.fillStyle = '#d9c193';
  roundRect(ctx, sgX - 6, eaveY + 16, 24, 18, 4);
  ctx.fill();
  ctx.strokeStyle = 'rgba(70, 46, 22, 0.7)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fillStyle = b.roof;
  ctx.beginPath();
  ctx.arc(sgX + 6, eaveY + 25, 5, 0, Math.PI * 2);
  ctx.fill();
}

/** Windmill Hill: a tapered tower, conical cap and four lattice sails turning slowly in the wind. */
function drawWindmill(ctx, b, state) {
  const { x, y, w, wallH } = b;
  const t = state.time;
  const baseW = w / 2 + 12;
  const topW = w / 2 - 10;
  const topY = y - wallH;
  drawShadow(ctx, x - 14, y + 5, w * 0.8, 17, 0.3);
  // Tower body.
  const tg = ctx.createLinearGradient(x - baseW, 0, x + baseW, 0);
  tg.addColorStop(0, shade(b.wall, 0.2));
  tg.addColorStop(0.55, b.wall);
  tg.addColorStop(1, shade(b.wall, -0.24));
  ctx.fillStyle = tg;
  ctx.beginPath();
  ctx.moveTo(x - baseW, y);
  ctx.lineTo(x - topW, topY);
  ctx.lineTo(x + topW, topY);
  ctx.lineTo(x + baseW, y);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(84, 62, 38, 0.62)';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Shaded right face for roundness.
  ctx.fillStyle = 'rgba(60, 44, 30, 0.16)';
  ctx.beginPath();
  ctx.moveTo(x + baseW * 0.28, y);
  ctx.lineTo(x + topW * 0.3, topY);
  ctx.lineTo(x + topW, topY);
  ctx.lineTo(x + baseW, y);
  ctx.closePath();
  ctx.fill();
  // Stone skirt.
  ctx.fillStyle = '#9d8c70';
  ctx.beginPath();
  ctx.moveTo(x - baseW - 3, y);
  ctx.lineTo(x - baseW + 2, y - 16);
  ctx.lineTo(x + baseW - 2, y - 16);
  ctx.lineTo(x + baseW + 3, y);
  ctx.closePath();
  ctx.fill();
  // Timber bands.
  ctx.strokeStyle = 'rgba(104, 74, 42, 0.5)';
  ctx.lineWidth = 3;
  for (const f of [0.3, 0.62]) {
    const yy = y - wallH * f;
    const hw = baseW + (topW - baseW) * f;
    line(ctx, x - hw + 1, yy, x + hw - 1, yy);
  }
  // Door and windows.
  ctx.fillStyle = b.door;
  roundRect(ctx, x - 12, y - 36, 24, 36, 11);
  ctx.fill();
  ctx.strokeStyle = 'rgba(52, 34, 18, 0.85)';
  ctx.lineWidth = 2;
  ctx.stroke();
  const glow = lampGlow(state);
  drawWindow(ctx, x, y - wallH * 0.46, 14, glow, '#8a4d3a');
  drawWindow(ctx, x, y - wallH * 0.72, 12, glow, '#8a4d3a');

  // Cap.
  ctx.fillStyle = shade(b.roof, -0.15);
  ctx.beginPath();
  ctx.moveTo(x - topW - 8, topY + 2);
  ctx.quadraticCurveTo(x - topW * 0.5, topY - 24, x, topY - 34);
  ctx.quadraticCurveTo(x + topW * 0.5, topY - 24, x + topW + 8, topY + 2);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(50, 28, 16, 0.7)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Sails: hub on the cap front, four lattice blades rotating with the wind.
  const hub = { x, y: topY - 6 };
  const angle = t * 0.55;
  ctx.save();
  ctx.translate(hub.x, hub.y);
  for (let i = 0; i < 4; i += 1) {
    ctx.save();
    ctx.rotate(angle + (i * Math.PI) / 2);
    // Spar.
    ctx.strokeStyle = '#6b4a2c';
    ctx.lineWidth = 5;
    line(ctx, 6, 0, 112, 0);
    // Sail cloth: lattice frame with cream panels.
    ctx.fillStyle = 'rgba(246, 236, 210, 0.92)';
    ctx.fillRect(16, -11, 92, 22);
    ctx.strokeStyle = '#7c5a34';
    ctx.lineWidth = 2;
    ctx.strokeRect(16, -11, 92, 22);
    ctx.lineWidth = 1.3;
    for (let k = 1; k < 5; k += 1) {
      line(ctx, 16 + k * 18.4, -11, 16 + k * 18.4, 11);
      line(ctx, 16 + k * 18.4 - 9, -11, 16 + k * 18.4 - 9, 11);
    }
    line(ctx, 16, 0, 108, 0);
    // Red stripe near the tip.
    ctx.fillStyle = 'rgba(200, 67, 58, 0.85)';
    ctx.fillRect(88, -11, 7, 22);
    ctx.restore();
  }
  ctx.fillStyle = '#5c3a1c';
  ctx.beginPath();
  ctx.arc(0, 0, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd479';
  ctx.beginPath();
  ctx.arc(0, 0, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** The Old Ember Lighthouse: a tall striped tower with a gallery, lantern room and dome. */
function drawLighthouse(ctx, b, state) {
  const { x, y, wallH } = b;
  const baseH = 32;
  const topH = 20;
  const topY = y - wallH;
  const t = state.time;
  const lit = state.quests.lampLit;
  drawShadow(ctx, x - 22, y + 6, 56, 17, 0.32);
  // Rocky plinth.
  ctx.fillStyle = '#8a8f9e';
  ctx.beginPath();
  ctx.ellipse(x, y + 2, baseH + 16, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#a6acb9';
  ctx.beginPath();
  ctx.ellipse(x, y - 2, baseH + 10, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  // Striped tapered tower: six bands, white and beacon red.
  const bands = 6;
  const atY = (f) => y - wallH * f;
  const atW = (f) => baseH + (topH - baseH) * f;
  for (let i = 0; i < bands; i += 1) {
    const f0 = i / bands;
    const f1 = (i + 1) / bands;
    const isRed = i % 2 === 1;
    const g = ctx.createLinearGradient(x - atW(f0), 0, x + atW(f0), 0);
    const base = isRed ? '#c8433a' : '#f5efe2';
    g.addColorStop(0, shade(base, 0.16));
    g.addColorStop(0.5, base);
    g.addColorStop(1, shade(base, -0.28));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x - atW(f0), atY(f0));
    ctx.lineTo(x - atW(f1), atY(f1));
    ctx.lineTo(x + atW(f1), atY(f1));
    ctx.lineTo(x + atW(f0), atY(f0));
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(62, 48, 36, 0.35)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }
  // Outline edges.
  ctx.strokeStyle = 'rgba(56, 42, 32, 0.7)';
  ctx.lineWidth = 2.2;
  line(ctx, x - baseH, y, x - topH, topY);
  line(ctx, x + baseH, y, x + topH, topY);
  // Door and small windows.
  ctx.fillStyle = b.door;
  roundRect(ctx, x - 11, y - 36, 22, 36, 11);
  ctx.fill();
  ctx.strokeStyle = 'rgba(40, 26, 14, 0.85)';
  ctx.lineWidth = 2;
  ctx.stroke();
  const glow = lampGlow(state);
  for (const f of [0.4, 0.64]) drawWindow(ctx, x, y - wallH * f, 12, lit ? Math.max(glow, 0.85) : glow, '#8c3a32');

  // Gallery deck and balustrade.
  ctx.fillStyle = '#5d4a3c';
  roundRect(ctx, x - topH - 12, topY - 8, (topH + 12) * 2, 10, 4);
  ctx.fill();
  ctx.strokeStyle = '#3c2e24';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.strokeStyle = '#3c2e24';
  ctx.lineWidth = 2;
  for (let i = -4; i <= 4; i += 1) {
    line(ctx, x + i * 7.6, topY - 8, x + i * 7.6, topY - 22);
  }
  line(ctx, x - topH - 10, topY - 22, x + topH + 10, topY - 22);
  line(ctx, x - topH - 10, topY - 15, x + topH + 10, topY - 15);

  // Lantern room: glass cage with a warm lamp when lit, cold glass when dark.
  const lanY = topY - 34;
  ctx.fillStyle = '#4b3a2e';
  roundRect(ctx, x - 18, lanternRoomBottom(topY), 36, 34, 4);
  ctx.fill();
  const glass = ctx.createLinearGradient(0, lanY - 16, 0, lanY + 16);
  if (lit) {
    glass.addColorStop(0, '#fff6cc');
    glass.addColorStop(0.5, '#ffd978');
    glass.addColorStop(1, '#ffb347');
  } else {
    glass.addColorStop(0, '#c8dbe2');
    glass.addColorStop(1, '#86a6b6');
  }
  ctx.fillStyle = glass;
  ctx.fillRect(x - 13, lanY - 16, 26, 34);
  ctx.strokeStyle = '#3c2e24';
  ctx.lineWidth = 2;
  ctx.strokeRect(x - 13, lanY - 16, 26, 34);
  for (const mx of [-5, 5]) line(ctx, x + mx, lanY - 16, x + mx, lanY + 18);

  // Dome roof and finial.
  ctx.fillStyle = b.roof;
  ctx.beginPath();
  ctx.moveTo(x - 22, lanY - 16);
  ctx.quadraticCurveTo(x - 18, lanY - 44, x, lanY - 52);
  ctx.quadraticCurveTo(x + 18, lanY - 44, x + 22, lanY - 16);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(40, 20, 12, 0.75)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.strokeStyle = '#3c2e24';
  ctx.lineWidth = 3;
  line(ctx, x, lanY - 52, x, lanY - 72);
  ctx.fillStyle = '#ffd479';
  ctx.beginPath();
  ctx.arc(x, lanY - 74, 4, 0, Math.PI * 2);
  ctx.fill();

  // Lit lamp: pulsing halo and extra glow on the nearby ground.
  if (lit) {
    const pulse = 0.82 + 0.18 * Math.sin(t * 3.1);
    const g = ctx.createRadialGradient(x, lanY + 1, 3, x, lanY + 1, 110);
    g.addColorStop(0, `rgba(255, 240, 180, ${0.75 * pulse})`);
    g.addColorStop(0.35, `rgba(255, 205, 110, ${0.32 * pulse})`);
    g.addColorStop(1, 'rgba(255, 200, 100, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, lanY + 1, 110, 0, Math.PI * 2);
    ctx.fill();
  }
}

function lanternRoomBottom(topY) {
  return topY - 42;
}

/** Ember Shrine: a ring of broken pillars around a still-glowing ember altar. */
function drawRuin(ctx, b, state) {
  const { x, y } = b;
  const t = state.time;
  drawShadow(ctx, x, y + 4, 54, 14, 0.24);
  // Back pillars.
  const pillars = [[-36, -34, 44], [36, -34, 38], [-50, -4, 30], [50, -4, 34], [-22, -48, 26], [24, -50, 32]];
  for (const [dx, dy, h] of pillars) {
    drawShadow(ctx, x + dx, y + dy + 4, 9, 4, 0.25);
    ctx.fillStyle = '#aab0bd';
    ctx.fillRect(x + dx - 6, y + dy - h, 12, h);
    ctx.fillStyle = '#8a909e';
    ctx.fillRect(x + dx + 1, y + dy - h, 5, h);
    ctx.fillStyle = '#c3c8d3';
    ctx.fillRect(x + dx - 8, y + dy - h - 4, 16, 5);
    if (h > 34) ctx.fillRect(x + dx - 8, y + dy - 1, 16, 5);
  }
  // Altar: stone block with a shallow ember bowl and rising sparks.
  ctx.fillStyle = '#8d93a2';
  roundRect(ctx, x - 22, y - 18, 44, 20, 4);
  ctx.fill();
  ctx.strokeStyle = 'rgba(40, 44, 58, 0.7)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fillStyle = '#ff9a4d';
  ctx.beginPath();
  ctx.ellipse(x, y - 19, 14, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  const glow = ctx.createRadialGradient(x, y - 26, 2, x, y - 26, 52);
  glow.addColorStop(0, 'rgba(255, 170, 90, 0.6)');
  glow.addColorStop(1, 'rgba(255, 170, 90, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y - 26, 52, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 5; i += 1) {
    const k = ((t * 0.5 + i / 5) % 1 + 1) % 1;
    ctx.fillStyle = `rgba(255, 190, 110, ${(1 - k) * 0.8})`;
    ctx.beginPath();
    ctx.arc(x + Math.sin(k * 9 + i * 2) * 8, y - 22 - k * 46, 1.8 + (1 - k) * 1.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Building dispatcher: picks the right art routine for each structure. */
export function drawBuilding(ctx, b, state) {
  if (b.style === 'windmill') drawWindmill(ctx, b, state);
  else if (b.style === 'lighthouse') drawLighthouse(ctx, b, state);
  else if (b.style === 'ruin') drawRuin(ctx, b, state);
  else if (b.style === 'hall') drawHall(ctx, b, state);
  else drawGableHouse(ctx, b, state);
}

// ---- village props ---------------------------------------------------------------------------

function drawWell(ctx, p, state) {
  const { x, y } = p;
  drawShadow(ctx, x, y + 3, 30, 11, 0.26);
  // Stone drum.
  ctx.fillStyle = '#9a958c';
  ctx.beginPath();
  ctx.ellipse(x, y, 25, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#878279';
  ctx.fillRect(x - 25, y - 14, 50, 14);
  ctx.fillStyle = '#a8a299';
  ctx.beginPath();
  ctx.ellipse(x, y - 14, 25, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#23506a';
  ctx.beginPath();
  ctx.ellipse(x, y - 13, 17, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  // Stone joints.
  ctx.strokeStyle = 'rgba(60, 56, 50, 0.45)';
  ctx.lineWidth = 1.3;
  for (const dx of [-12, 1, 13]) line(ctx, x + dx, y - 13, x + dx, y);
  // Posts, crossbeam and little roof.
  ctx.fillStyle = '#7c5a34';
  ctx.fillRect(x - 21, y - 56, 5, 44);
  ctx.fillRect(x + 16, y - 56, 5, 44);
  ctx.fillRect(x - 25, y - 58, 50, 5);
  ctx.fillStyle = '#8a4d3a';
  ctx.beginPath();
  ctx.moveTo(x - 31, y - 57);
  ctx.lineTo(x - 12, y - 78);
  ctx.lineTo(x + 12, y - 78);
  ctx.lineTo(x + 31, y - 57);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(50, 28, 16, 0.7)';
  ctx.lineWidth = 1.8;
  ctx.stroke();
  line(ctx, x - 12, y - 78, x + 12, y - 78);
  // Rope and bucket.
  const swing = Math.sin(state.time * 1.4) * 0.08;
  ctx.save();
  ctx.translate(x, y - 53);
  ctx.rotate(swing);
  ctx.strokeStyle = '#e6d3ac';
  ctx.lineWidth = 1.8;
  line(ctx, 0, 0, 0, 26);
  ctx.fillStyle = '#8a6a44';
  ctx.fillRect(-6, 26, 12, 10);
  ctx.strokeStyle = '#4f3820';
  ctx.lineWidth = 1.3;
  ctx.strokeRect(-6, 26, 12, 10);
  ctx.restore();
}

function drawStall(ctx, s) {
  const { x, y, w } = s;
  drawShadow(ctx, x, y + 3, w * 0.62, 10, 0.24);
  // Counter and cloth.
  ctx.fillStyle = '#8a5f33';
  roundRect(ctx, x - w / 2, y - 20, w, 22, 3);
  ctx.fill();
  ctx.strokeStyle = '#4f3419';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fillStyle = '#e7d7b4';
  ctx.fillRect(x - w / 2, y - 22, w, 6);
  // Goods on the counter.
  const goods = ['#e0a43f', '#c8433a', '#6fae4f', '#e8d17a'];
  for (let i = 0; i < 5; i += 1) {
    ctx.fillStyle = goods[i % goods.length];
    ctx.beginPath();
    ctx.arc(x - w / 2 + 8 + i * 10.5, y - 25, 3.6, 0, Math.PI * 2);
    ctx.fill();
  }
  // Posts.
  ctx.fillStyle = '#7c5a34';
  ctx.fillRect(x - w / 2 + 2, y - 62, 4, 44);
  ctx.fillRect(x + w / 2 - 6, y - 62, 4, 44);
  // Striped awning.
  const stripes = 6;
  for (let i = 0; i < stripes; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? s.awning : '#f6ecd4';
    ctx.beginPath();
    ctx.moveTo(x - w / 2 - 9 + (i * (w + 8)) / stripes, y - 56);
    ctx.lineTo(x - w / 2 - 9 + ((i + 1) * (w + 8)) / stripes, y - 56);
    ctx.lineTo(x - w / 2 - 2 + ((i + 1) * (w + 2)) / stripes, y - 74);
    ctx.lineTo(x - w / 2 - 2 + (i * (w + 2)) / stripes, y - 74);
    ctx.closePath();
    ctx.fill();
  }
  // Scalloped valance.
  for (let i = 0; i < stripes; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? s.awning : '#f6ecd4';
    ctx.beginPath();
    ctx.arc(x - w / 2 - 9 + ((i + 0.5) * (w + 8)) / stripes, y - 56, (w + 8) / stripes / 2, 0, Math.PI);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(60, 36, 20, 0.5)';
  ctx.lineWidth = 1.6;
  line(ctx, x - w / 2 - 9, y - 56, x + w / 2 - 1, y - 56);
}

function drawLamp(ctx, l, state) {
  const { x, y } = l;
  const glow = lampGlow(state);
  drawShadow(ctx, x, y + 1, 9, 4, 0.3);
  ctx.fillStyle = '#4d3a2a';
  ctx.fillRect(x - 3.2, y - 52, 6.4, 52);
  ctx.fillStyle = '#6b5238';
  ctx.fillRect(x - 5, y - 5, 10, 6);
  // Curved arm.
  ctx.strokeStyle = '#4d3a2a';
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(x, y - 50);
  ctx.quadraticCurveTo(x + 2, y - 62, x + 14, y - 60);
  ctx.stroke();
  // Lantern box.
  ctx.fillStyle = glow > 0.2 ? '#ffe08f' : '#d9c393';
  roundRect(ctx, x + 8, y - 62, 12, 15, 3);
  ctx.fill();
  ctx.strokeStyle = '#3c2b1c';
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.fillStyle = '#3c2b1c';
  ctx.fillRect(x + 7, y - 65, 14, 4);
  if (glow > 0.1) {
    const g = ctx.createRadialGradient(x + 14, y - 55, 2, x + 14, y - 55, 76);
    g.addColorStop(0, `rgba(255, 214, 130, ${0.55 * glow})`);
    g.addColorStop(0.45, `rgba(255, 190, 100, ${0.18 * glow})`);
    g.addColorStop(1, 'rgba(255, 190, 100, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x + 14, y - 55, 76, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawSign(ctx, s) {
  const { x, y } = s;
  ctx.save();
  ctx.font = '700 11px system-ui, sans-serif';
  const lines = s.twoLines ? s.text.split('  ') : [s.text];
  const textW = Math.max(...lines.map((ln) => ctx.measureText(ln).width));
  const boardW = textW + 16;
  const boardH = lines.length * 13 + 9;
  drawShadow(ctx, x, y + 1, 12, 5, 0.28);
  ctx.fillStyle = '#6b4a2c';
  ctx.fillRect(x - 3, y - 36, 6, 36);
  ctx.fillStyle = '#e2cb9d';
  roundRect(ctx, x - boardW / 2, y - 36 - boardH + 4, boardW, boardH, 4);
  ctx.fill();
  ctx.strokeStyle = 'rgba(74, 48, 24, 0.85)';
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.fillStyle = '#4a3018';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < lines.length; i += 1) {
    ctx.fillText(lines[i], x, y - 36 - boardH + 4 + 9 + i * 13);
  }
  ctx.restore();
}

function drawFence(ctx, f) {
  const dx = f.x2 - f.x1;
  const dy = f.y2 - f.y1;
  const len = Math.hypot(dx, dy);
  const posts = Math.max(2, Math.round(len / 22));
  // Rails.
  ctx.strokeStyle = '#b98e5c';
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(f.x1, f.y1 - 22);
  ctx.lineTo(f.x2, f.y2 - 22);
  ctx.moveTo(f.x1, f.y1 - 11);
  ctx.lineTo(f.x2, f.y2 - 11);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(74, 48, 24, 0.45)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(f.x1, f.y1 - 20.4);
  ctx.lineTo(f.x2, f.y2 - 20.4);
  ctx.stroke();
  for (let i = 0; i <= posts; i += 1) {
    const t = i / posts;
    const px = f.x1 + dx * t;
    const py = f.y1 + dy * t;
    ctx.fillStyle = '#8a643c';
    ctx.fillRect(px - 2.8, py - 28, 5.6, 29);
    ctx.fillStyle = '#c29a66';
    ctx.fillRect(px - 2.8, py - 28, 2.2, 29);
  }
}

function drawHaystack(ctx, p) {
  const { x, y } = p;
  drawShadow(ctx, x, y + 2, 22, 8, 0.24);
  const g = ctx.createLinearGradient(x - 18, y - 30, x + 18, y);
  g.addColorStop(0, '#e8c363');
  g.addColorStop(1, '#c49a3e');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(x - 19, y);
  ctx.quadraticCurveTo(x - 20, y - 26, x, y - 32);
  ctx.quadraticCurveTo(x + 20, y - 26, x + 19, y);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(110, 80, 26, 0.55)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 236, 170, 0.6)';
  ctx.lineWidth = 1.3;
  for (let i = -2; i <= 2; i += 1) {
    ctx.beginPath();
    ctx.moveTo(x + i * 6, y - 4);
    ctx.quadraticCurveTo(x + i * 5.4, y - 16, x + i * 3.2, y - 26);
    ctx.stroke();
  }
}

function drawCrate(ctx, c) {
  const { x, y } = c;
  drawShadow(ctx, x, y + 1, 11, 5, 0.26);
  ctx.fillStyle = '#b98a52';
  ctx.fillRect(x - 9, y - 17, 18, 18);
  ctx.strokeStyle = '#5c3a1c';
  ctx.lineWidth = 1.6;
  ctx.strokeRect(x - 9, y - 17, 18, 18);
  ctx.strokeStyle = 'rgba(92, 58, 28, 0.6)';
  line(ctx, x - 9, y - 8, x + 9, y - 8);
  line(ctx, x - 9, y - 17, x + 9, y + 1);
}

/** Mirror Lake Dock: a plank pier on posts reaching from the shore to the moored ferry. */
function drawDock(ctx, dock, state) {
  const { x1, y1, x2, y2 } = dock;
  const w = x2 - x1;
  const h = y2 - y1;
  // Posts standing in the water, drawn behind the deck.
  ctx.fillStyle = '#5f4326';
  for (const px of [x1 + 8, x1 + w * 0.5, x2 - 8]) {
    ctx.fillRect(px - 4, y2 - 2, 8, 16);
    ctx.fillRect(px - 4, y1 - 12, 8, 12);
  }
  // Deck.
  ctx.fillStyle = '#b98a52';
  roundRect(ctx, x1, y1, w, h, 4);
  ctx.fill();
  const g = ctx.createLinearGradient(0, y1, 0, y2);
  g.addColorStop(0, 'rgba(255, 238, 196, 0.28)');
  g.addColorStop(1, 'rgba(60, 36, 16, 0.26)');
  ctx.fillStyle = g;
  roundRect(ctx, x1, y1, w, h, 4);
  ctx.fill();
  ctx.strokeStyle = 'rgba(74, 46, 22, 0.7)';
  ctx.lineWidth = 2;
  roundRect(ctx, x1, y1, w, h, 4);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(74, 46, 22, 0.5)';
  ctx.lineWidth = 1.4;
  for (let x = x1 + 10; x < x2; x += 11) line(ctx, x, y1 + 3, x, y2 - 3);
  // Bollards with a coil of rope at the end.
  for (const [bx, by] of [[x2 - 8, y1 + 6], [x2 - 8, y2 - 8], [x1 + 8, y1 + 8]]) {
    ctx.fillStyle = '#5f4326';
    roundRect(ctx, bx - 4, by - 12, 8, 14, 3);
    ctx.fill();
  }
  ctx.strokeStyle = '#e6d3ac';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.ellipse(x2 - 10, (y1 + y2) / 2, 7, 4, 0, 0, Math.PI * 2);
  ctx.stroke();
}

function drawCampfire(ctx, p, state) {
  const { x, y } = p;
  const t = state.time;
  drawShadow(ctx, x, y + 1, 16, 7, 0.25);
  ctx.fillStyle = '#8a8d96';
  for (let i = 0; i < 7; i += 1) {
    const a = (i / 7) * Math.PI * 2;
    ctx.beginPath();
    ctx.ellipse(x + Math.cos(a) * 13, y + Math.sin(a) * 6.5, 4.6, 3.4, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = '#6b4a2c';
  ctx.lineWidth = 4;
  line(ctx, x - 9, y - 2, x + 8, y - 9);
  line(ctx, x - 8, y - 9, x + 9, y - 2);
  // Flickering flame.
  const flick = 1 + Math.sin(t * 9.3) * 0.12 + Math.sin(t * 5.1) * 0.08;
  const fg = ctx.createLinearGradient(0, y - 34, 0, y - 2);
  fg.addColorStop(0, '#ffe27a');
  fg.addColorStop(0.55, '#ff9a3d');
  fg.addColorStop(1, '#e2542a');
  ctx.fillStyle = fg;
  ctx.beginPath();
  ctx.moveTo(x - 8, y - 4);
  ctx.quadraticCurveTo(x - 9, y - 20 * flick, x + Math.sin(t * 6) * 2.5, y - 32 * flick);
  ctx.quadraticCurveTo(x + 9, y - 20 * flick, x + 8, y - 4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#fff3b8';
  ctx.beginPath();
  ctx.moveTo(x - 3.4, y - 5);
  ctx.quadraticCurveTo(x - 4, y - 14 * flick, x + Math.sin(t * 7) * 1.5, y - 20 * flick);
  ctx.quadraticCurveTo(x + 4, y - 13 * flick, x + 3.4, y - 5);
  ctx.closePath();
  ctx.fill();
  const glow = ctx.createRadialGradient(x, y - 14, 2, x, y - 14, 64);
  glow.addColorStop(0, 'rgba(255, 170, 80, 0.42)');
  glow.addColorStop(1, 'rgba(255, 170, 80, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y - 14, 64, 0, Math.PI * 2);
  ctx.fill();
}

function drawBoatRack(ctx, p) {
  const { x, y } = p;
  drawShadow(ctx, x, y + 2, 30, 8, 0.26);
  // Overturned rowboat drying on trestles.
  ctx.fillStyle = '#b07c46';
  ctx.beginPath();
  ctx.moveTo(x - 28, y - 8);
  ctx.quadraticCurveTo(x - 22, y - 30, x, y - 32);
  ctx.quadraticCurveTo(x + 22, y - 30, x + 28, y - 8);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#5c3a1c';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(92, 58, 28, 0.55)';
  ctx.lineWidth = 1.5;
  for (const dx of [-14, 0, 14]) {
    ctx.beginPath();
    ctx.moveTo(x + dx, y - 10);
    ctx.quadraticCurveTo(x + dx * 0.8, y - 22, x + dx * 0.45, y - 31);
    ctx.stroke();
  }
  ctx.fillStyle = '#6b4a2c';
  ctx.fillRect(x - 20, y - 10, 5, 12);
  ctx.fillRect(x + 15, y - 10, 5, 12);
}

/**
 * Builds every static item that stands on the land, tagged with an x/y so render-world can cull,
 * merge with actors and y-sort the whole scene. Each item's draw(ctx) paints it into world space.
 */
export function buildStaticItems(state) {
  const items = [];
  const P = PROPS;
  for (const b of state.world.buildings) {
    // Skip the lighthouse's own base once the scene can cull it; anchor at the door.
    items.push({ x: b.x, y: b.y, sortY: b.y, w: b.w + 60, top: b.style === 'lighthouse' ? 420 : b.style === 'windmill' ? 330 : 140, draw: (ctx) => drawBuilding(ctx, b, state) });
  }
  for (const tree of state.world.trees) {
    items.push({ x: tree.x, y: tree.y, sortY: tree.y, w: 60, top: tree.h + 20, draw: (ctx) => drawTree(ctx, tree, state) });
  }
  const add = (x, y, w, top, draw) => items.push({ x, y, sortY: y, w, top, draw });
  add(P.well.x, P.well.y, 40, 90, (ctx) => drawWell(ctx, P.well, state));
  for (const s of P.stalls) add(s.x, s.y, 44, 84, (ctx) => drawStall(ctx, s));
  for (const l of P.lamps) add(l.x, l.y, 30, 150, (ctx) => drawLamp(ctx, l, state));
  for (const s of P.signs) add(s.x, s.y, 90, 90, (ctx) => drawSign(ctx, s));
  for (const f of P.fences) add((f.x1 + f.x2) / 2, Math.max(f.y1, f.y2) - 4, Math.abs(f.x2 - f.x1) / 2 + 20, 40, (ctx) => drawFence(ctx, f));
  for (const h of P.haystacks) add(h.x, h.y, 26, 40, (ctx) => drawHaystack(ctx, h));
  for (const c of P.crates) add(c.x, c.y, 14, 26, (ctx) => drawCrate(ctx, c));
  add(P.campfire.x, P.campfire.y, 26, 100, (ctx) => drawCampfire(ctx, P.campfire, state));
  add(P.boatRack.x, P.boatRack.y, 36, 40, (ctx) => drawBoatRack(ctx, P.boatRack));
  add((P.dock.x1 + P.dock.x2) / 2, P.dock.y1 + 2, P.dock.x2 - P.dock.x1 + 10, 30, (ctx) => drawDock(ctx, P.dock, state));
  return items;
}

/** Bridge label anchors (so the minimap and map can reuse the same names). */
export const BRIDGE_NAMES = BRIDGES.map((b) => b.name);
