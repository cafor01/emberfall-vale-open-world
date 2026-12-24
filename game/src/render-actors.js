// render-actors.js — every living or moving thing drawn into the world: the courier, villagers and
// quest markers, the ferry boat and courier cart, glowing planks and ember shards, the lighthouse
// beam, and small drawing helpers (shadows, pills, rounded rectangles) shared by the scenery.

import { BOAT, COLORS, OUTFITS } from './config.js';
import { PLANKS, SHARDS } from './world-data.js';

/** Rounded rectangle path helper (kept local so the drawing modules share one shape language). */
export function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

/** Soft ground shadow, skewed away from the upper-right sun. */
export function drawShadow(ctx, x, y, rx, ry, alpha = 0.26) {
  ctx.save();
  ctx.fillStyle = `rgba(22, 28, 42, ${alpha})`;
  ctx.beginPath();
  ctx.ellipse(x - rx * 0.28, y + ry * 0.25, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** A small rounded pill of text with a translucent backing, used for names and markers. */
export function drawPill(ctx, text, x, y, opts = {}) {
  const font = opts.font ?? '600 13px system-ui, sans-serif';
  const padX = opts.padX ?? 8;
  const padY = opts.padY ?? 4;
  ctx.save();
  ctx.font = font;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const w = ctx.measureText(text).width + padX * 2;
  const h = 12 + padY * 2;
  const py = y - h;
  ctx.fillStyle = opts.bg ?? 'rgba(16, 22, 36, 0.72)';
  roundRect(ctx, x - w / 2, py, w, h, opts.radius ?? h / 2);
  ctx.fill();
  if (opts.border) {
    ctx.strokeStyle = opts.border;
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }
  ctx.fillStyle = opts.color ?? '#fdf6e6';
  ctx.fillText(text, x, py + h / 2 + 0.5);
  ctx.restore();
}

/** Gold quest marker: a floating diamond with a "!" (or other glyph). */
export function drawQuestMarker(ctx, glyph, x, y, time, color = '#ffd15c') {
  const bob = Math.sin(time * 3.2 + x * 0.05) * 4;
  const cy = y + bob;
  ctx.save();
  ctx.translate(x, cy);
  const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 30);
  glow.addColorStop(0, 'rgba(255, 210, 100, 0.55)');
  glow.addColorStop(1, 'rgba(255, 210, 100, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, 30, 0, Math.PI * 2);
  ctx.fill();
  // diamond
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = color;
  roundRect(ctx, -12, -12, 24, 24, 5);
  ctx.fill();
  ctx.strokeStyle = 'rgba(70, 42, 8, 0.85)';
  ctx.lineWidth = 2.4;
  ctx.stroke();
  ctx.rotate(-Math.PI / 4);
  ctx.fillStyle = '#3b2606';
  ctx.font = '800 20px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(glyph, 0, 1);
  ctx.restore();
}

/**
 * Draws a cloaked person at (x,y) with their feet on the ground. Shared by the courier and every
 * villager: outfit colours, optional hat, backpack and lantern, facing and stride decide the pose.
 */
export function drawCloakedFigure(ctx, look) {
  const { x, y, facing, bob = 0, stride = 0, moving = false, outfit, hat = true, pack = true, running = false, state } = look;
  const fx = Math.cos(facing);
  const fy = Math.sin(facing);
  const side = fx < -0.3 ? -1 : 1;
  const swing = moving ? Math.sin(stride) * (running ? 6.5 : 4.6) : 0;
  const hop = bob;
  const baseY = y;
  const bodyBottom = baseY - 15 - hop;
  const bodyTop = baseY - 40 - hop;
  const headY = baseY - 47 - hop;
  const flutter = Math.sin(stride * 0.9 + 1.3) * (moving ? 2.2 : 0.8);

  drawShadow(ctx, x, y + 1, 15, 6, 0.3);

  // Legs and boots.
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#3a2e2a';
  ctx.lineWidth = 5.2;
  ctx.beginPath();
  ctx.moveTo(x - 4.2, bodyBottom);
  ctx.lineTo(x - 4.6 + swing * 0.8, baseY - 3);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x + 4.2, bodyBottom);
  ctx.lineTo(x + 4.6 - swing * 0.8, baseY - 3);
  ctx.stroke();
  ctx.fillStyle = '#2a201d';
  ctx.beginPath();
  ctx.ellipse(x - 4.6 + swing * 0.9 + fx * 2, baseY - 1.5, 5, 2.8, 0, 0, Math.PI * 2);
  ctx.ellipse(x + 4.6 - swing * 0.9 + fx * 2, baseY - 1.5, 5, 2.8, 0, 0, Math.PI * 2);
  ctx.fill();

  // Backpack behind the body, on the side away from travel.
  if (pack) {
    const bx = x - side * 12 - fx * 3;
    ctx.fillStyle = outfit.pack;
    roundRect(ctx, bx - 7, bodyTop + 5, 13, 22, 4);
    ctx.fill();
    ctx.strokeStyle = 'rgba(60, 38, 16, 0.65)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    // Rolled blanket on top of the pack.
    ctx.fillStyle = '#e9dcc0';
    roundRect(ctx, bx - 8, bodyTop + 1, 15, 7, 3.5);
    ctx.fill();
    ctx.strokeStyle = 'rgba(90, 62, 30, 0.6)';
    ctx.beginPath();
    ctx.moveTo(bx - 3, bodyTop + 1);
    ctx.lineTo(bx - 3, bodyTop + 8);
    ctx.stroke();
    // A cream letter tube pokes out while the courier carries the elder's letter.
    if (look.letter) {
      ctx.save();
      ctx.translate(bx + side * 5, bodyTop + 6);
      ctx.rotate(side * -0.5);
      ctx.fillStyle = '#fff3d6';
      roundRect(ctx, -3, -10, 6.5, 16, 2);
      ctx.fill();
      ctx.fillStyle = '#c8433a';
      ctx.beginPath();
      ctx.arc(0.2, -8, 2.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  // Cloak: a tapered body that flares at the hem and flutters while walking.
  const grad = ctx.createLinearGradient(x, bodyTop, x, bodyBottom + 6);
  grad.addColorStop(0, outfit.cloak);
  grad.addColorStop(1, outfit.cloakDark);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(x - 8.5, bodyTop);
  ctx.quadraticCurveTo(x - 12.5, (bodyTop + bodyBottom) / 2, x - 14.5 - flutter * 0.5, bodyBottom + 3);
  ctx.lineTo(x + 13.5 + flutter * 0.4, bodyBottom + 3);
  ctx.quadraticCurveTo(x + 11.5, (bodyTop + bodyBottom) / 2, x + 8.5, bodyTop);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(18, 22, 44, 0.5)';
  ctx.lineWidth = 1.3;
  ctx.stroke();
  // Cloak hem trim.
  ctx.strokeStyle = outfit.trim;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(x - 13.6 - flutter * 0.5, bodyBottom + 2.2);
  ctx.lineTo(x + 12.8 + flutter * 0.4, bodyBottom + 2.2);
  ctx.stroke();
  // Front seam highlight.
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(x - side * 3, bodyTop + 5);
  ctx.lineTo(x - side * 3 + flutter * 0.3, bodyBottom);
  ctx.stroke();

  // Scarf streaming behind the neck, in the trim colour.
  ctx.fillStyle = outfit.trim;
  ctx.beginPath();
  ctx.moveTo(x - 7, bodyTop + 1);
  ctx.lineTo(x + 7, bodyTop + 1);
  ctx.lineTo(x + side * 2 + flutter * 2.4, bodyTop + 6.5);
  ctx.lineTo(x - side * 9 - flutter * 2.8, bodyTop + 6 + (moving ? 2.5 : 0.5));
  ctx.closePath();
  ctx.fill();

  // Hood and head.
  ctx.fillStyle = outfit.cloakDark;
  ctx.beginPath();
  ctx.arc(x, headY, 10.2, Math.PI * 0.95, Math.PI * 2.05);
  ctx.lineTo(x + 8.5, headY + 5);
  ctx.lineTo(x - 8.5, headY + 5);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = outfit.skin;
  ctx.beginPath();
  ctx.arc(x + fx * 1.6, headY + 0.4, 6.9, 0, Math.PI * 2);
  ctx.fill();
  // Face only when the courier is not turned fully away from the camera.
  if (fy > -0.55) {
    ctx.fillStyle = '#2c2420';
    const eyeShift = fx * 2.0;
    ctx.beginPath();
    ctx.arc(x + eyeShift - 2.3, headY + 0.8, 1.15, 0, Math.PI * 2);
    ctx.arc(x + eyeShift + 2.3, headY + 0.8, 1.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(140, 84, 52, 0.7)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(x + eyeShift, headY + 2.4, 2.4, 0.25, Math.PI - 0.25);
    ctx.stroke();
  } else {
    // Back of the hood: a lighter seam.
    ctx.strokeStyle = 'rgba(255,255,255,0.2)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(x, headY, 7.5, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();
  }

  // Hat: a wide-brimmed traveller's hat with a band and a small feather.
  if (hat) {
    ctx.fillStyle = outfit.hat;
    ctx.beginPath();
    ctx.ellipse(x, headY - 4.6, 14.5, 4.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(x, headY - 8.4, 8.2, 6.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(90, 66, 34, 0.55)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(x, headY - 4.6, 14.5, 4.4, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = outfit.trim;
    ctx.fillRect(x - 8.2, headY - 7.2, 16.4, 2.6);
    if (look.feather) {
      ctx.strokeStyle = '#fff1cf';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(x + side * 6, headY - 8.4);
      ctx.quadraticCurveTo(x + side * 13, headY - 14, x + side * 17, headY - 10.5);
      ctx.stroke();
    }
  }

  // Lantern in the leading hand; it glows when dusk falls.
  if (look.lantern) {
    const lx = x + side * 14 + fx * 2;
    const ly = bodyBottom - 1 + Math.sin(stride + 0.6) * 1.2;
    ctx.strokeStyle = 'rgba(70, 48, 26, 0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + side * 9, bodyTop + 13);
    ctx.lineTo(lx, ly - 7);
    ctx.stroke();
    ctx.fillStyle = '#ffd27a';
    roundRect(ctx, lx - 3.6, ly - 8, 7.2, 9, 2);
    ctx.fill();
    ctx.strokeStyle = '#5a3c20';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    const glow = 0.35 + 0.35 * (look.dusk ?? 0);
    const g = ctx.createRadialGradient(lx, ly - 3, 1, lx, ly - 3, 26);
    g.addColorStop(0, `rgba(255, 214, 130, ${glow})`);
    g.addColorStop(1, 'rgba(255, 214, 130, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(lx, ly - 3, 26, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Draws the courier. Hidden while seated in a boat (the boat draws its own rider). */
export function drawPlayer(ctx, state) {
  const player = state.player;
  const active = state.activeVehicle;
  if (active && active.kind === 'boat') return;
  if (active && active.kind === 'cart') return; // the cart draws the rider on its bench
  const dusk = state.lighting ? Math.min(1, (state.lighting.dusk ?? 0) + (state.lighting.night ?? 0) * 1.6) : 0;
  drawCloakedFigure(ctx, {
    x: player.x, y: player.y, facing: player.facing, bob: player.bob, stride: player.stride,
    moving: player.moving, running: player.running, outfit: OUTFITS.courier,
    pack: true, hat: true, feather: true, letter: state.quests.hasLetter, lantern: true,
    state, dusk,
  });
}

/** Draws a villager with their name and any quest marker floating above. */
export function drawNpc(ctx, state, npc) {
  drawCloakedFigure(ctx, {
    x: npc.x, y: npc.y, facing: npc.facing, bob: npc.bob, stride: npc.stride, moving: npc.moving,
    outfit: npc.outfit, pack: npc.role === 'villager' ? false : true, hat: npc.role !== 'villager' || npc.id !== 'pip',
    feather: npc.role === 'elder', lantern: npc.role === 'odo' || npc.id === 'pip', state,
    dusk: state.lighting ? Math.min(1, (state.lighting.dusk ?? 0) + (state.lighting.night ?? 0) * 1.5) : 0,
  });
  // Name plate and role hint.
  const isNear = Math.hypot(npc.x - state.player.x, npc.y - state.player.y) < 150;
  drawPill(ctx, npc.name, npc.x, npc.y - 66, {
    font: isNear ? '700 13px system-ui, sans-serif' : '600 12px system-ui, sans-serif',
    bg: isNear ? 'rgba(24, 30, 48, 0.86)' : 'rgba(20, 26, 42, 0.6)',
    color: isNear ? '#ffe6b0' : '#f4ead6',
    border: isNear ? 'rgba(255, 214, 140, 0.55)' : undefined,
    padX: 7, padY: 3,
  });
  const marker = npc._marker;
  if (marker) {
    const markerY = npc.y - (marker === '?' ? 86 : 92);
    drawQuestMarker(ctx, marker, npc.x, markerY, state.time, marker === '!' ? '#ffd15c' : marker === '?' ? '#a9d6ff' : '#ffb0a0');
  }
}

/** Draws the ferry boat (rotated to its heading), its oars, lantern and any rider. */
export function drawBoat(ctx, state, boat, rider) {
  const t = state.time;
  ctx.save();
  ctx.translate(boat.x, boat.y + boat.bob);
  // Water shadow.
  ctx.fillStyle = 'rgba(10, 40, 60, 0.32)';
  ctx.beginPath();
  ctx.ellipse(-3, 7, 38, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.rotate(boat.facing);
  const rocking = Math.sin(t * 1.9) * 0.035 + (boat.speed > 30 ? Math.sin(t * 5.5) * 0.02 : 0);
  ctx.rotate(rocking);

  // Oars sweep back and forth while rowing.
  const row = Math.sin(boat.rowPhase * 2.2);
  ctx.strokeStyle = '#7c5a34';
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(4, side * 9);
    ctx.lineTo(-12 + row * 8, side * (24 + row * 4));
    ctx.stroke();
    ctx.fillStyle = '#c99a5a';
    ctx.beginPath();
    ctx.ellipse(-13 + row * 8, side * (25 + row * 4), 7, 3.4, side * 0.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Hull: pointed bow at +x, square-ish stern at -x.
  const hull = ctx.createLinearGradient(0, -12, 0, 12);
  hull.addColorStop(0, '#b07c46');
  hull.addColorStop(1, '#84582f');
  ctx.fillStyle = hull;
  ctx.beginPath();
  ctx.moveTo(36, 0);
  ctx.quadraticCurveTo(22, -13, 2, -12);
  ctx.lineTo(-26, -10);
  ctx.quadraticCurveTo(-36, -8, -35, 0);
  ctx.quadraticCurveTo(-36, 8, -26, 10);
  ctx.lineTo(2, 12);
  ctx.quadraticCurveTo(22, 13, 36, 0);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#5c3a1c';
  ctx.lineWidth = 2.2;
  ctx.stroke();
  // Inner well and thwarts.
  ctx.fillStyle = '#5e3e20';
  ctx.beginPath();
  ctx.ellipse(0, 0, 26, 7.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#d0a064';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-14, -8);
  ctx.lineTo(-14, 8);
  ctx.moveTo(8, -8.5);
  ctx.lineTo(8, 8.5);
  ctx.stroke();
  // Cream gunwale stripe.
  ctx.strokeStyle = '#f1dfb4';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(31, -2);
  ctx.quadraticCurveTo(22, -10.5, 2, -10);
  ctx.lineTo(-26, -8.4);
  ctx.stroke();

  // Small mast with a furled red-striped sail.
  ctx.strokeStyle = '#6b4a2c';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(14, -2);
  ctx.lineTo(14, -44);
  ctx.stroke();
  ctx.fillStyle = '#e9dcc0';
  roundRect(ctx, 8, -42, 13, 19, 5);
  ctx.fill();
  ctx.fillStyle = '#c8433a';
  ctx.fillRect(8, -36, 13, 4);
  ctx.fillRect(8, -28, 13, 3);
  ctx.strokeStyle = 'rgba(90, 62, 30, 0.6)';
  ctx.lineWidth = 1.2;
  roundRect(ctx, 8, -42, 13, 19, 5);
  ctx.stroke();

  // Bow lantern.
  ctx.fillStyle = '#ffd27a';
  ctx.beginPath();
  ctx.arc(27, -6, 4.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#5a3c20';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  const glow = ctx.createRadialGradient(27, -6, 1, 27, -6, 24);
  glow.addColorStop(0, 'rgba(255, 214, 130, 0.55)');
  glow.addColorStop(1, 'rgba(255, 214, 130, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(27, -6, 24, 0, Math.PI * 2);
  ctx.fill();

  // Rider sits in the stern; draw them upright in world space after un-rotating.
  if (rider) {
    ctx.rotate(-rocking);
    ctx.rotate(-boat.facing);
    drawCloakedFigure(ctx, {
      x: -8, y: 2, facing: boat.facing + Math.sin(t * 1.2) * 0.12, bob: 1.5, stride: boat.rowPhase * 2, moving: true,
      outfit: OUTFITS.courier, hat: true, feather: true, pack: true, lantern: false, state,
    });
  }
  ctx.restore();
}

/** Draws the horse-drawn courier cart.
 *  Side-view art is flipped by heading; wheels, hooves, horse and rider all animate. */
export function drawCart(ctx, state, cart, rider) {
  const flip = Math.cos(cart.facing) < 0 ? -1 : 1;
  const moving = cart.speed > 12;
  const bounce = moving ? Math.abs(Math.sin(cart.hoofPhase * 2)) * 2.4 : 0;
  const t = state.time;
  ctx.save();
  ctx.translate(cart.x, cart.y);
  drawShadow(ctx, 6, 4, 62, 14, 0.3);
  ctx.scale(flip, 1);

  // Harness shafts from the cart to the horse.
  ctx.strokeStyle = '#6b4a2c';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(22, -26);
  ctx.lineTo(58, -34);
  ctx.moveTo(22, -18);
  ctx.lineTo(58, -26);
  ctx.stroke();

  // Horse (facing +x). Legs swing with the hoof phase.
  const legSwing = moving ? Math.sin(cart.hoofPhase * 2) * 7 : 0;
  ctx.strokeStyle = '#6d4526';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  const legs = [[52, 0], [60, 1], [74, 2], [82, 3]];
  for (const [lx, i] of legs) {
    const dir = i % 2 === 0 ? 1 : -1;
    ctx.beginPath();
    ctx.moveTo(lx, -24);
    ctx.lineTo(lx + legSwing * dir * (i < 2 ? 1 : -1) * 0.7, -4);
    ctx.stroke();
  }
  ctx.fillStyle = '#8a5a30';
  ctx.beginPath();
  ctx.ellipse(68, -34 - bounce * 0.6, 21, 12.5, -0.05, 0, Math.PI * 2);
  ctx.fill();
  // Neck and head.
  ctx.fillStyle = '#8a5a30';
  ctx.beginPath();
  ctx.moveTo(80, -42 - bounce * 0.6);
  ctx.lineTo(92, -58 - bounce * 0.6);
  ctx.lineTo(101, -55 - bounce * 0.6);
  ctx.lineTo(91, -34 - bounce * 0.6);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(99, -56 - bounce * 0.6, 10, 6, 0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3a2616';
  ctx.beginPath();
  ctx.moveTo(92, -61 - bounce * 0.6);
  ctx.lineTo(94, -70 - bounce * 0.6);
  ctx.lineTo(98, -62 - bounce * 0.6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#1f1712';
  ctx.beginPath();
  ctx.arc(101, -58 - bounce * 0.6, 1.7, 0, Math.PI * 2);
  ctx.fill();
  // Mane and tail.
  ctx.strokeStyle = '#3f2a18';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(84, -46 - bounce * 0.6);
  ctx.quadraticCurveTo(80, -56 - bounce * 0.6, 86, -60 - bounce * 0.6);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(48, -38 - bounce * 0.6);
  ctx.quadraticCurveTo(40, -30 + Math.sin(t * 6) * 3, 44, -18);
  ctx.stroke();
  // Red harness collar.
  ctx.strokeStyle = '#c8433a';
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(84, -40 - bounce * 0.6);
  ctx.lineTo(90, -48 - bounce * 0.6);
  ctx.stroke();

  // Cart bed, side boards and cargo.
  const body = ctx.createLinearGradient(0, -46, 0, -14);
  body.addColorStop(0, '#b98a52');
  body.addColorStop(1, '#8a5f33');
  ctx.fillStyle = body;
  roundRect(ctx, -30, -42, 54, 24, 4);
  ctx.fill();
  ctx.strokeStyle = '#5c3a1c';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(92, 58, 28, 0.55)';
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 3; i += 1) {
    ctx.beginPath();
    ctx.moveTo(-29, -35 + i * 7);
    ctx.lineTo(23, -35 + i * 7);
    ctx.stroke();
  }
  // Cargo: sacks, a barrel and spare planks poking out of the cart.
  ctx.fillStyle = '#e6d3ac';
  ctx.beginPath();
  ctx.ellipse(-16, -46, 10, 8, 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#d9c193';
  ctx.beginPath();
  ctx.ellipse(-2, -48, 9, 8, -0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8a5f33';
  roundRect(ctx, 8, -52, 12, 16, 3);
  ctx.fill();
  ctx.strokeStyle = '#5c3a1c';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.strokeStyle = '#d6b276';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-26, -46);
  ctx.lineTo(4, -56);
  ctx.stroke();

  // Wheels: spoked, turning with wheelPhase.
  for (const wx of [-14, 16]) {
    ctx.save();
    ctx.translate(wx, -15);
    ctx.rotate(cart.wheelPhase);
    ctx.fillStyle = '#7b532d';
    ctx.beginPath();
    ctx.arc(0, 0, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e3cfa8';
    ctx.beginPath();
    ctx.arc(0, 0, 10.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#7b532d';
    ctx.lineWidth = 2.4;
    for (let i = 0; i < 4; i += 1) {
      ctx.beginPath();
      ctx.moveTo(-9.5, 0);
      ctx.lineTo(9.5, 0);
      ctx.stroke();
      ctx.rotate(Math.PI / 4);
    }
    ctx.fillStyle = '#4f3419';
    ctx.beginPath();
    ctx.arc(0, 0, 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Rider on the front bench.
  if (rider) {
    ctx.save();
    ctx.translate(0, 0);
    drawCloakedFigure(ctx, {
      x: 2, y: -22, facing: 0, bob: 0, stride: 0, moving: false, outfit: OUTFITS.courier,
      hat: true, feather: true, pack: false, lantern: false, state,
    });
    ctx.restore();
  }
  ctx.restore();
}

/** A glowing oak plank pickup: light pillar, pulsing ground ring and a bobbing stack of planks. */
export function drawPlank(ctx, x, y, time) {
  const pulse = 0.5 + 0.5 * Math.sin(time * 3.1 + x * 0.03);
  const bob = Math.sin(time * 2.2 + x * 0.05) * 3;
  const g = ctx.createLinearGradient(0, y - 96, 0, y);
  g.addColorStop(0, 'rgba(255, 208, 110, 0)');
  g.addColorStop(0.55, `rgba(255, 208, 110, ${0.26 + pulse * 0.12})`);
  g.addColorStop(1, 'rgba(255, 208, 110, 0.42)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(x - 9, y);
  ctx.lineTo(x - 3, y - 96);
  ctx.lineTo(x + 3, y - 96);
  ctx.lineTo(x + 9, y);
  ctx.closePath();
  ctx.fill();
  // Ground ring.
  ctx.strokeStyle = `rgba(255, 214, 120, ${0.55 + pulse * 0.35})`;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.ellipse(x, y + 2, 22 + pulse * 5, 10 + pulse * 2.4, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = `rgba(255, 208, 110, ${0.16 + pulse * 0.1})`;
  ctx.beginPath();
  ctx.ellipse(x, y + 2, 22, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  // Plank stack.
  ctx.save();
  ctx.translate(x, y - 20 + bob);
  ctx.rotate(-0.28);
  ctx.fillStyle = '#c9975a';
  roundRect(ctx, -19, -5, 38, 9, 2.5);
  ctx.fill();
  ctx.strokeStyle = '#6d4a22';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.rotate(0.56);
  ctx.fillStyle = '#d9aa6c';
  roundRect(ctx, -19, -7, 38, 9, 2.5);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(90, 60, 28, 0.55)';
  for (const px of [-10, 8]) {
    ctx.beginPath();
    ctx.arc(px, -2.5, 1.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  // Sparkles orbiting.
  for (let i = 0; i < 3; i += 1) {
    const a = time * 1.7 + i * 2.1;
    ctx.fillStyle = `rgba(255, 238, 180, ${0.5 + 0.4 * Math.sin(a * 2)})`;
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * 17, y - 28 + Math.sin(a * 1.4) * 8, 2, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** An ember shard: a cyan crystal with a soft halo and a beam-spark that helps discovery. */
export function drawShard(ctx, x, y, time, index = 0) {
  const pulse = 0.5 + 0.5 * Math.sin(time * 2.6 + index * 1.3);
  const bob = Math.sin(time * 1.8 + index * 0.9) * 3.4;
  const halo = ctx.createRadialGradient(x, y - 22 + bob, 2, x, y - 22 + bob, 44);
  halo.addColorStop(0, `rgba(127, 231, 255, ${0.5 + pulse * 0.25})`);
  halo.addColorStop(0.5, 'rgba(127, 231, 255, 0.16)');
  halo.addColorStop(1, 'rgba(127, 231, 255, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(x, y - 22 + bob, 44, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = `rgba(140, 235, 255, ${0.4 + pulse * 0.3})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(x, y + 2, 15 + pulse * 4, 6 + pulse * 1.8, 0, 0, Math.PI * 2);
  ctx.stroke();
  // Crystal.
  ctx.save();
  ctx.translate(x, y - 24 + bob);
  ctx.rotate(Math.sin(time * 1.2 + index) * 0.16);
  const cg = ctx.createLinearGradient(-8, -16, 8, 16);
  cg.addColorStop(0, '#e8fdff');
  cg.addColorStop(0.45, '#7fe7ff');
  cg.addColorStop(1, '#2f8fc4');
  ctx.fillStyle = cg;
  ctx.beginPath();
  ctx.moveTo(0, -17);
  ctx.lineTo(9, -3);
  ctx.lineTo(5, 14);
  ctx.lineTo(-5, 14);
  ctx.lineTo(-9, -3);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.8)';
  ctx.lineWidth = 1.3;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, -17);
  ctx.lineTo(0, 14);
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.stroke();
  ctx.restore();
  // Tiny cross sparkle.
  const sx = x + Math.cos(time * 2 + index) * 15;
  const sy = y - 34 + Math.sin(time * 2.4 + index * 2) * 7;
  ctx.strokeStyle = `rgba(230, 250, 255, ${0.65 + 0.3 * pulse})`;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(sx - 4, sy);
  ctx.lineTo(sx + 4, sy);
  ctx.moveTo(sx, sy - 4);
  ctx.lineTo(sx, sy + 4);
  ctx.stroke();
}

/**
 * The rotating lighthouse beam: two long additive cones and a bright lamp halo. Only shines once
 * the lamp is lit; strongest at dusk, still visible faintly by day.
 */
export function drawBeaconBeam(ctx, state, lantern) {
  if (!state.quests.lampLit) return;
  const t = state.time;
  const angle = t * 0.62;
  const light = state.lighting ?? { dusk: 0, night: 0 };
  const strength = Math.min(1, 0.26 + (light.dusk ?? 0) * 0.5 + (light.night ?? 0) * 0.8);
  const length = 760;
  const spread = 0.105;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 2; i += 1) {
    const a = angle + i * Math.PI;
    const g = ctx.createRadialGradient(lantern.x, lantern.y, 8, lantern.x, lantern.y, length);
    g.addColorStop(0, `rgba(255, 240, 190, ${0.62 * strength})`);
    g.addColorStop(0.45, `rgba(255, 226, 150, ${0.26 * strength})`);
    g.addColorStop(1, 'rgba(255, 220, 140, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(lantern.x, lantern.y);
    ctx.lineTo(lantern.x + Math.cos(a - spread) * length, lantern.y + Math.sin(a - spread) * length * 0.82);
    ctx.lineTo(lantern.x + Math.cos(a + spread) * length, lantern.y + Math.sin(a + spread) * length * 0.82);
    ctx.closePath();
    ctx.fill();
  }
  const halo = ctx.createRadialGradient(lantern.x, lantern.y, 2, lantern.x, lantern.y, 120);
  halo.addColorStop(0, `rgba(255, 246, 210, ${0.95 * strength})`);
  halo.addColorStop(0.35, `rgba(255, 220, 140, ${0.45 * strength})`);
  halo.addColorStop(1, 'rgba(255, 220, 140, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(lantern.x, lantern.y, 120, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Exports the pickup positions that render-world sorts into the scene. */
export const PICKUP_LISTS = { planks: PLANKS, shards: SHARDS };
