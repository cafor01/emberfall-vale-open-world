// render-hud.js — the screen-space interface that sits above the world: quest panel with chapter,
// objective, direction arrow and distance; minimap; key prompts; dialogue and toasts; quest-complete
// banner; off-screen objective pointer; controls strip; and the title splash overlay.

import { COLORS } from './config.js';
import { currentObjective } from './quests.js';
import { drawMinimap } from './minimap.js';
import { roundRect } from './render-actors.js';

const UI_FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const SERIF = 'Georgia, "Times New Roman", serif';

/** Splits text into lines that fit maxWidth at the context's current font. */
export function wrapText(ctx, text, maxWidth) {
  const words = String(text).split(/\s+/);
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/** A little key cap like [E]. */
function drawKeyCap(ctx, label, x, y, w = 28, h = 28) {
  ctx.save();
  ctx.fillStyle = 'rgba(255, 214, 120, 0.95)';
  roundRect(ctx, x, y, w, h, 7);
  ctx.fill();
  ctx.strokeStyle = 'rgba(74, 44, 8, 0.9)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#2f1e06';
  ctx.font = `800 ${Math.round(h * 0.6)}px ${UI_FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w / 2, y + h / 2 + 1);
  ctx.restore();
}

/** Dark rounded HUD panel with a warm edge and soft drop shadow. */
function panel(ctx, x, y, w, h, radius = 12, alpha = 0.82, edge = COLORS.panelEdge, glow = 0) {
  ctx.save();
  ctx.shadowColor = 'rgba(4, 8, 18, 0.55)';
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = 5;
  ctx.fillStyle = `rgba(17, 24, 38, ${alpha})`;
  roundRect(ctx, x, y, w, h, radius);
  ctx.fill();
  ctx.shadowColor = 'transparent';
  if (glow > 0.01) {
    ctx.shadowColor = `rgba(255, 206, 110, ${glow})`;
    ctx.shadowBlur = 22;
  }
  ctx.strokeStyle = glow > 0.01 ? `rgba(255, 224, 150, ${Math.min(1, 0.5 + glow)})` : edge;
  ctx.lineWidth = glow > 0.01 ? 2.4 : 1.6;
  roundRect(ctx, x, y, w, h, radius);
  ctx.stroke();
  ctx.restore();
}

/** Quest panel, top-left: brand row, clock, chapter, objective, arrow, distance and shard counter. */
function drawQuestPanel(ctx, state, objective) {
  const x = 18;
  const y = 16;
  const w = 408;
  const flash = state.quests.chapterFlash > 0 ? Math.min(1, state.quests.chapterFlash / 2.6) * (0.6 + 0.4 * Math.sin(state.time * 9)) : 0;
  ctx.save();
  ctx.font = `700 17.5px ${UI_FONT}`;
  const lines = wrapText(ctx, objective.text, w - 34);
  const textH = lines.length * 22;
  const h = 78 + textH + 34;
  panel(ctx, x, y, w, h, 14, 0.84, COLORS.panelEdge, flash);

  // Brand row.
  const emX = x + 24;
  const emY = y + 22;
  ctx.save();
  ctx.translate(emX, emY);
  ctx.rotate(Math.PI / 4);
  const eg = ctx.createLinearGradient(-8, -8, 8, 8);
  eg.addColorStop(0, '#ffe6a0');
  eg.addColorStop(1, '#f08a3c');
  ctx.fillStyle = eg;
  roundRect(ctx, -7.5, -7.5, 15, 15, 3.5);
  ctx.fill();
  ctx.strokeStyle = 'rgba(60, 30, 6, 0.8)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.restore();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = COLORS.gold;
  ctx.font = `800 14px ${SERIF}`;
  ctx.fillText('EMBERFALL VALE', x + 40, y + 23);
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(253, 246, 230, 0.86)';
  ctx.font = `700 13px ${UI_FONT}`;
  const hourLabel = state.lighting ? state.lighting.label : 'Day';
  ctx.fillText(`${state.clockLabel ?? ''} · ${hourLabel}`, x + w - 15, y + 23);
  ctx.strokeStyle = 'rgba(255, 226, 166, 0.22)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x + 14, y + 38);
  ctx.lineTo(x + w - 14, y + 38);
  ctx.stroke();

  // Chapter line.
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffcf7a';
  ctx.font = `800 13px ${UI_FONT}`;
  ctx.fillText(`${objective.stageLabel}  ·  ${objective.chapterTitle}`, x + 18, y + 54);

  // Objective.
  ctx.fillStyle = COLORS.text;
  ctx.font = `700 17.5px ${UI_FONT}`;
  let ty = y + 79;
  for (const line of lines) {
    ctx.fillText(line, x + 18, ty);
    ty += 22;
  }

  // Arrow + distance.
  const player = state.activeVehicle ?? state.player;
  const dist = Math.hypot(objective.x - player.x, objective.y - player.y);
  const angle = Math.atan2(objective.y - player.y, objective.x - player.x);
  const ay = y + h - 20;
  const ax = x + 34;
  const pulse = 0.5 + 0.5 * Math.sin(state.time * 4.2);
  ctx.save();
  ctx.translate(ax, ay);
  ctx.fillStyle = `rgba(255, 209, 92, ${0.22 + pulse * 0.16})`;
  ctx.beginPath();
  ctx.arc(0, 0, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 209, 92, 0.8)';
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.rotate(angle);
  ctx.fillStyle = '#ffd15c';
  ctx.strokeStyle = 'rgba(60, 34, 6, 0.9)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(11, 0);
  ctx.lineTo(-6, -7.5);
  ctx.lineTo(-2.5, 0);
  ctx.lineTo(-6, 7.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffe2a6';
  ctx.font = `800 16px ${UI_FONT}`;
  ctx.fillText(formatMetres(dist), x + 56, ay + 1);
  ctx.fillStyle = 'rgba(253, 246, 230, 0.62)';
  ctx.font = `600 12.5px ${UI_FONT}`;
  ctx.fillText(`to ${objective.label}`, x + 58 + ctx.measureText(formatMetres(dist)).width + 18, ay + 1);

  // Shard counter, right side of the bottom row.
  ctx.textAlign = 'right';
  ctx.fillStyle = '#8fe9ff';
  ctx.font = `800 15px ${UI_FONT}`;
  ctx.fillText(`◆ ${state.quests.shards} / ${state.shardsAll.length}`, x + w - 16, ay + 1);
  ctx.fillStyle = 'rgba(253, 246, 230, 0.6)';
  ctx.font = `600 11.5px ${UI_FONT}`;
  ctx.fillText('shards', x + w - 66, ay + 1);
  ctx.restore();
  return h;
}

/** Compact metres label used by the HUD ("412 m" or "1.2 km"). */
export function formatMetres(worldPixels) {
  const metres = worldPixels * 0.25;
  if (metres >= 1000) return `${(metres / 1000).toFixed(1)} km`;
  return `${Math.round(metres)} m`;
}

/** Context prompt at the bottom centre, e.g. [E] Talk to Elder Aldric. */
function drawPrompt(ctx, state, prompt, lift) {
  if (!prompt) return;
  const { w, h } = state.view;
  ctx.save();
  ctx.font = `700 18px ${UI_FONT}`;
  const textW = ctx.measureText(prompt.label).width;
  const boxW = textW + 76;
  const boxH = 46;
  const bx = (w - boxW) / 2;
  const by = h - lift - boxH;
  panel(ctx, bx, by, boxW, boxH, 23, 0.86, 'rgba(255, 214, 130, 0.65)');
  // Pulsing key cap.
  const pulse = 0.5 + 0.5 * Math.sin(state.time * 4.6);
  ctx.shadowColor = `rgba(255, 209, 92, ${0.4 + pulse * 0.4})`;
  ctx.shadowBlur = 14;
  drawKeyCap(ctx, 'E', bx + 10, by + 9, 28, 28);
  ctx.shadowColor = 'transparent';
  ctx.fillStyle = COLORS.text;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = `700 18px ${UI_FONT}`;
  ctx.fillText(prompt.label, bx + 48, by + boxH / 2 + 1);
  ctx.restore();
}

/** Dialogue box with the speaker's name and wrapped line, bottom centre. */
function drawDialogue(ctx, state) {
  const d = state.dialogue;
  if (!d) return;
  const { w, h } = state.view;
  const boxW = Math.min(780, w - 120);
  ctx.save();
  ctx.font = `600 16.5px ${UI_FONT}`;
  const lines = wrapText(ctx, d.text, boxW - 44);
  const boxH = 46 + lines.length * 23;
  const bx = (w - boxW) / 2;
  const by = h - 38 - boxH;
  const fade = Math.min(1, d.timer / 0.5);
  ctx.globalAlpha = fade;
  panel(ctx, bx, by, boxW, boxH, 14, 0.9, 'rgba(255, 214, 130, 0.6)');
  // Name tab.
  ctx.font = `800 13px ${SERIF}`;
  const nameW = ctx.measureText(d.name.toUpperCase()).width + 34;
  ctx.fillStyle = 'rgba(255, 209, 92, 0.96)';
  roundRect(ctx, bx + 20, by - 13, nameW, 26, 8);
  ctx.fill();
  ctx.fillStyle = '#2c1c05';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(d.name.toUpperCase(), bx + 37, by + 1);
  // Text.
  ctx.fillStyle = COLORS.text;
  ctx.font = `600 16.5px ${UI_FONT}`;
  let ty = by + 32;
  for (const line of lines) {
    ctx.fillText(line, bx + 22, ty);
    ty += 23;
  }
  // Little speech tail.
  ctx.fillStyle = 'rgba(17, 24, 38, 0.9)';
  ctx.beginPath();
  ctx.moveTo(bx + 52, by + boxH - 1);
  ctx.lineTo(bx + 64, by + boxH + 10);
  ctx.lineTo(bx + 78, by + boxH - 1);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** Small fading toasts stacked above the controls strip on the left. */
function drawToasts(ctx, state) {
  const { h } = state.view;
  ctx.save();
  let y = h - 70;
  let shown = 0;
  for (let i = state.toasts.length - 1; i >= 0 && shown < 4; i -= 1) {
    const toast = state.toasts[i];
    const alpha = Math.min(1, toast.timer / 0.6);
    if (alpha <= 0) continue;
    ctx.globalAlpha = alpha;
    ctx.font = `600 14.5px ${UI_FONT}`;
    const textW = ctx.measureText(toast.text).width;
    const bw = textW + 46;
    const bx = 18;
    ctx.fillStyle = 'rgba(17, 24, 38, 0.84)';
    roundRect(ctx, bx, y - 16, bw, 32, 16);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 214, 130, 0.4)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = '#ffd479';
    ctx.beginPath();
    ctx.arc(bx + 17, y, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = COLORS.text;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(toast.text, bx + 30, y + 1);
    y -= 40;
    shown += 1;
  }
  ctx.restore();
}

/** Quest-complete / chapter banner that slides in at the top centre and holds while flagged. */
function drawBanner(ctx, state) {
  const b = state.banner;
  if (!b) return;
  const { w } = state.view;
  const t = b.hold ? state.time - (b.startedAt ?? state.time - 1) : b.life - b.timer;
  const inK = Math.min(1, t / 0.35);
  const outK = b.hold ? 1 : Math.min(1, b.timer / 0.5);
  const scale = 0.86 + 0.14 * (1 - Math.pow(1 - inK, 3));
  ctx.save();
  ctx.globalAlpha = Math.min(1, outK) * Math.min(1, inK * 1.5);
  ctx.font = `800 36px ${SERIF}`;
  const titleW = ctx.measureText(b.title).width;
  ctx.font = `600 17px ${UI_FONT}`;
  const subW = ctx.measureText(b.sub).width;
  const boxW = Math.max(600, Math.max(titleW, subW) + 120);
  const boxH = 112;
  ctx.translate(w / 2, 64);
  ctx.scale(scale, scale);
  // Glow rays behind the banner.
  const glow = ctx.createRadialGradient(0, 0, 20, 0, 0, boxW * 0.62);
  glow.addColorStop(0, 'rgba(255, 196, 92, 0.32)');
  glow.addColorStop(1, 'rgba(255, 196, 92, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.ellipse(0, 0, boxW * 0.62, 130, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 8;
  const grad = ctx.createLinearGradient(0, -boxH / 2, 0, boxH / 2);
  grad.addColorStop(0, 'rgba(40, 28, 22, 0.95)');
  grad.addColorStop(1, 'rgba(22, 18, 26, 0.95)');
  ctx.fillStyle = grad;
  roundRect(ctx, -boxW / 2, -boxH / 2, boxW, boxH, 16);
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = '#ffd479';
  ctx.lineWidth = 2.6;
  roundRect(ctx, -boxW / 2, -boxH / 2, boxW, boxH, 16);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 212, 121, 0.35)';
  ctx.lineWidth = 1.2;
  roundRect(ctx, -boxW / 2 + 7, -boxH / 2 + 7, boxW - 14, boxH - 14, 11);
  ctx.stroke();
  // Side ornaments.
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(side * (boxW / 2 - 30), 0);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = '#ffd479';
    roundRect(ctx, -7, -7, 14, 14, 3);
    ctx.fill();
    ctx.restore();
  }
  // Title.
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `800 36px ${SERIF}`;
  ctx.fillStyle = 'rgba(20, 10, 4, 0.6)';
  ctx.fillText(b.title, 0, -16 + 2.5);
  const tg = ctx.createLinearGradient(0, -38, 0, 4);
  tg.addColorStop(0, '#fff3c8');
  tg.addColorStop(1, '#ffbf4d');
  ctx.fillStyle = tg;
  ctx.fillText(b.title, 0, -16);
  // Subtitle.
  ctx.font = `600 17px ${UI_FONT}`;
  ctx.fillStyle = 'rgba(253, 246, 230, 0.95)';
  ctx.fillText(b.sub, 0, 26);
  ctx.restore();
}

/** Off-screen objective pointer pinned to the view edge with a distance chip. */
function drawObjectivePointer(ctx, state, objective) {
  const { w, h } = state.view;
  const player = state.activeVehicle ?? state.player;
  const sx = (objective.x - state.camera.x) * state.camera.zoom + w / 2;
  const sy = (objective.y - state.camera.y) * state.camera.zoom + h / 2;
  const padX = 74;
  const padTop = 170;
  const padBottom = 130;
  if (sx > padX && sx < w - padX && sy > padTop && sy < h - padBottom) return;
  const cx = w / 2;
  const cy = h / 2;
  const dx = sx - cx;
  const dy = sy - cy;
  const halfW = w / 2 - padX;
  const halfH = h / 2 - 150;
  const scale = Math.min(halfW / Math.max(1, Math.abs(dx)), halfH / Math.max(1, Math.abs(dy)));
  const px = cx + dx * scale;
  const py = cy + dy * scale;
  const angle = Math.atan2(dy, dx);
  const pulse = 0.5 + 0.5 * Math.sin(state.time * 4.5);
  ctx.save();
  ctx.translate(px, py);
  ctx.fillStyle = `rgba(20, 26, 42, ${0.6 + pulse * 0.2})`;
  ctx.beginPath();
  ctx.arc(0, 0, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 209, 92, 0.9)';
  ctx.lineWidth = 2.2;
  ctx.stroke();
  ctx.rotate(angle);
  ctx.fillStyle = '#ffd15c';
  ctx.strokeStyle = 'rgba(60, 34, 6, 0.9)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(19, 0);
  ctx.lineTo(4, -10);
  ctx.lineTo(7, 0);
  ctx.lineTo(4, 10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.rotate(-angle);
  ctx.fillStyle = '#ffe6b0';
  ctx.font = `800 12px ${UI_FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(formatMetres(Math.hypot(objective.x - player.x, objective.y - player.y)), 0, 40);
  ctx.restore();
}

/** One-line controls reminder at the bottom right. */
function drawControlsStrip(ctx, state) {
  const { w, h } = state.view;
  const text = 'WASD move · Shift run · E interact · M map · Click waypoint · Wheel zoom';
  ctx.save();
  ctx.font = `600 12.5px ${UI_FONT}`;
  const tw = ctx.measureText(text).width;
  const bw = tw + 26;
  ctx.fillStyle = 'rgba(17, 24, 38, 0.62)';
  roundRect(ctx, 16, h - 36, bw, 24, 12);
  ctx.fill();
  ctx.fillStyle = 'rgba(253, 246, 232, 0.82)';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 29, h - 23.5);
  ctx.restore();
}

/** A small "you are riding" chip at bottom-left while a vehicle is active. */
function drawVehicleChip(ctx, state) {
  const v = state.activeVehicle;
  if (!v) return;
  const { h } = state.view;
  const speed = Math.round(v.speed * 0.25);
  const cap = v.kind === 'boat' ? 'Ferry Boat' : 'Courier Cart';
  const extra = v.kind === 'cart' ? (v.onRoad ? 'on road' : 'off road') : 'on the water';
  const text = `${cap} · ${extra} · ${(speed * 3.6).toFixed(0)} km/h`;
  ctx.save();
  ctx.font = `700 14px ${UI_FONT}`;
  const tw = ctx.measureText(text).width;
  ctx.fillStyle = 'rgba(17, 24, 38, 0.8)';
  roundRect(ctx, 18, h - 78, tw + 34, 32, 16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 214, 130, 0.45)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = '#ffd479';
  ctx.beginPath();
  ctx.arc(33, h - 62, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.text;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 45, h - 61);
  ctx.restore();
}

/**
 * The title splash overlay. The live world renders behind it from the cover camera; the overlay
 * carries the game name, the controls, a one-line pitch and the pulsing prompt to begin.
 */
export function drawSplash(ctx, state) {
  const { w, h } = state.view;
  ctx.save();
  // Soft dark wash and warm centre glow so the title reads over the landscape.
  const wash = ctx.createLinearGradient(0, 0, 0, h);
  wash.addColorStop(0, 'rgba(8, 12, 28, 0.74)');
  wash.addColorStop(0.5, 'rgba(10, 14, 30, 0.5)');
  wash.addColorStop(1, 'rgba(8, 10, 22, 0.82)');
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, w, h);
  const glow = ctx.createRadialGradient(w / 2, h * 0.36, 40, w / 2, h * 0.36, h * 0.75);
  glow.addColorStop(0, 'rgba(255, 176, 84, 0.24)');
  glow.addColorStop(0.6, 'rgba(255, 140, 60, 0.06)');
  glow.addColorStop(1, 'rgba(255, 140, 60, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  // Title.
  ctx.font = `800 86px ${SERIF}`;
  ctx.shadowColor = 'rgba(0, 0, 0, 0.6)';
  ctx.shadowBlur = 28;
  ctx.shadowOffsetY = 6;
  const tg = ctx.createLinearGradient(0, h * 0.22 - 44, 0, h * 0.22 + 44);
  tg.addColorStop(0, '#fff5cf');
  tg.addColorStop(0.55, '#ffd071');
  tg.addColorStop(1, '#f08f3a');
  ctx.fillStyle = tg;
  ctx.fillText('EMBERFALL VALE', w / 2, h * 0.22);
  ctx.shadowColor = 'transparent';
  // Subtitle with rule lines.
  ctx.font = `italic 700 25px ${SERIF}`;
  ctx.fillStyle = '#fde9c4';
  ctx.fillText('An Open-World Courier\'s Tale', w / 2, h * 0.22 + 68);
  ctx.strokeStyle = 'rgba(255, 214, 130, 0.7)';
  ctx.lineWidth = 2;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(w / 2 + side * 220, h * 0.22 + 68);
    ctx.lineTo(w / 2 + side * 330, h * 0.22 + 68);
    ctx.stroke();
  }
  ctx.font = `600 16px ${UI_FONT}`;
  ctx.fillStyle = 'rgba(253, 246, 232, 0.88)';
  ctx.fillText('Village  ·  Stone Bridge  ·  Windmill Hill  ·  Mirror Lake  ·  Old Ember Beacon', w / 2, h * 0.22 + 108);

  // Controls card.
  const cw = 700;
  const ch = 188;
  const cx = (w - cw) / 2;
  const cy = h * 0.52;
  panel(ctx, cx, cy, cw, ch, 16, 0.8, 'rgba(255, 214, 130, 0.5)');
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.gold;
  ctx.font = `800 13px ${SERIF}`;
  ctx.fillText('HOW TO PLAY', cx + 34, cy + 28);
  ctx.strokeStyle = 'rgba(255, 226, 166, 0.25)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(cx + 34, cy + 42);
  ctx.lineTo(cx + cw - 34, cy + 42);
  ctx.stroke();
  const rows = [
    ['WASD', 56, 'Walk the vale (Shift to run)'], ['E', 28, 'Talk · pick up · board · light'],
    ['M', 28, 'Open the Traveller\'s Map'], ['Click', 56, 'Set a waypoint flag'],
    ['Wheel', 56, 'Zoom the camera'], ['Enter', 56, 'Begin the journey'],
  ];
  for (let i = 0; i < rows.length; i += 1) {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const rx = cx + 34 + col * 326;
    const ry = cy + 68 + row * 38;
    drawKeyCap(ctx, rows[i][0], rx, ry - 14, rows[i][1], 28);
    ctx.fillStyle = 'rgba(253, 246, 232, 0.9)';
    ctx.font = `600 15px ${UI_FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(rows[i][2], rx + rows[i][1] + 12, ry + 1);
  }

  // Begin prompt.
  const pulse = 0.5 + 0.5 * Math.sin(state.time * 3.6);
  const py = h - 132;
  ctx.textAlign = 'center';
  ctx.font = `800 27px ${UI_FONT}`;
  ctx.shadowColor = `rgba(255, 190, 80, ${0.5 + pulse * 0.4})`;
  ctx.shadowBlur = 20;
  ctx.fillStyle = '#fff0c8';
  ctx.fillText('Click / press Enter to play', w / 2, py);
  ctx.shadowColor = 'transparent';
  ctx.font = `600 15px ${UI_FONT}`;
  ctx.fillStyle = 'rgba(253, 246, 232, 0.78)';
  ctx.fillText('Carry the elder\'s letter, mend Ember Bridge, light the Old Beacon at dusk — and find ten ember shards.', w / 2, py + 38);
  ctx.font = `600 12.5px ${UI_FONT}`;
  ctx.fillStyle = 'rgba(253, 246, 232, 0.55)';
  ctx.fillText('Original world · canvas 2D · plays offline · 3 quests · 8 villagers · 10 shards · 2 vehicles', w / 2, h - 28);
  ctx.restore();
}

/**
 * Draws every HUD layer in screen space. The corner minimap, quest panel and banner are always on;
 * the splash covers them before the player begins.
 */
export function drawHud(ctx, state) {
  const { w, h } = state.view;
  const objective = state.objective ?? currentObjective(state);
  if (state.splash && !state.shot) {
    drawSplash(ctx, state);
    return;
  }
  // Minimap, top-right.
  drawMinimap(ctx, state, w - 16 - 258, 16, 258);
  // Objective pointer to off-screen objectives.
  drawObjectivePointer(ctx, state, objective);
  // Quest panel, top-left.
  drawQuestPanel(ctx, state, objective);
  // Vehicle chip.
  drawVehicleChip(ctx, state);
  // Toasts above the prompt on the left.
  drawToasts(ctx, state);
  // Dialogue and prompt.
  const hasDialogue = Boolean(state.dialogue);
  drawPrompt(ctx, state, state.prompt, hasDialogue ? 165 : 66);
  drawDialogue(ctx, state);
  // Banner on top of everything.
  drawBanner(ctx, state);
  // Controls strip (hidden when the full map is open).
  if (!state.fullMap) drawControlsStrip(ctx, state);
}
