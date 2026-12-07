// Rendering for The Clockmaker's Last Letter.
// Everything is drawn on one canvas in a hand-painted storybook style:
// warm paper tones, wobbly ink outlines, soft lamplight. No images, no
// fonts from the network — only canvas paths and system serif/sans fonts.

import { DIALOGUE_Y, FLOOR_Y, INVENTORY_Y, ITEMS, LETTER_TEXT, SCENES, TOPBAR_H, VIEW } from './data.js';
import { clockText, objective } from './state.js';

export const BUTTONS = {
  mute: { id: 'mute', x: 1160, y: 8, w: 52, h: 30 },
  restart: { id: 'restart', x: 1218, y: 8, w: 54, h: 30 },
};

/** Deterministic wobble so hand-drawn lines stay put between frames. */
export function wob(seed, amp = 1.6) {
  const s = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return (s - Math.floor(s) - 0.5) * 2 * amp;
}

function ink(ctx, color, width = 2) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
}

/** A slightly wobbly straight line — the storybook ink stroke. */
export function sketchLine(ctx, x1, y1, x2, y2, seed = 1) {
  const mx = (x1 + x2) / 2 + wob(seed, 2.4);
  const my = (y1 + y2) / 2 + wob(seed + 9, 2.4);
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.quadraticCurveTo(mx, my, x2, y2);
  ctx.stroke();
}

function sketchRect(ctx, x, y, w, h, seed = 1) {
  ctx.beginPath();
  ctx.moveTo(x + wob(seed), y + wob(seed + 1));
  ctx.lineTo(x + w + wob(seed + 2), y + wob(seed + 3));
  ctx.lineTo(x + w + wob(seed + 4), y + h + wob(seed + 5));
  ctx.lineTo(x + wob(seed + 6), y + h + wob(seed + 7));
  ctx.closePath();
}

function sketchCircle(ctx, x, y, r, seed = 1) {
  ctx.beginPath();
  for (let i = 0; i <= 14; i += 1) {
    const a = (i / 14) * Math.PI * 2;
    const rr = r + wob(seed + i * 3, 1.8);
    const px = x + Math.cos(a) * rr;
    const py = y + Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function fillText(ctx, text, x, y, font, color, align = 'left') {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(text, x, y);
}

/** Shared night-sky backdrop: gradient, stars, and a big sleepy moon. */
function nightSky(ctx, moonX, moonY) {
  const g = ctx.createLinearGradient(0, TOPBAR_H, 0, 620);
  g.addColorStop(0, '#1c2340');
  g.addColorStop(0.55, '#2c3358');
  g.addColorStop(1, '#4a3f5e');
  ctx.fillStyle = g;
  ctx.fillRect(0, TOPBAR_H, VIEW.w, 620 - TOPBAR_H);
  ctx.fillStyle = '#ffe9a8';
  for (let i = 0; i < 46; i += 1) {
    const sx = 20 + ((i * 173) % 1240);
    const sy = 60 + ((i * 97) % 220);
    const r = 0.8 + ((i * 7) % 3) * 0.5;
    ctx.globalAlpha = 0.35 + ((i * 13) % 10) / 16;
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#f7e8b0';
  sketchCircle(ctx, moonX, moonY, 44, 5);
  ctx.fill();
  ctx.fillStyle = '#e8d48f';
  ctx.beginPath(); ctx.arc(moonX - 14, moonY - 8, 7, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(moonX + 12, moonY + 12, 5, 0, Math.PI * 2); ctx.fill();
}

function floorPlanks(ctx, y0, y1, base, dark) {
  ctx.fillStyle = base;
  ctx.fillRect(0, y0, VIEW.w, y1 - y0);
  ink(ctx, dark, 1.5);
  for (let y = y0 + 14; y < y1; y += 22) {
    ctx.beginPath();
    ctx.moveTo(0, y + wob(y, 1));
    ctx.lineTo(VIEW.w, y + wob(y + 4, 1));
    ctx.stroke();
  }
  ctx.globalAlpha = 0.25;
  ctx.fillStyle = dark;
  for (let i = 0; i < 12; i += 1) {
    const x = (i * 211) % VIEW.w;
    ctx.fillRect(x, y0, 2, y1 - y0);
  }
  ctx.globalAlpha = 1;
}

/** The great clock's face, with hands set to the game's current time. */
function drawClockFace(ctx, cx, cy, r, state, t) {
  ctx.fillStyle = '#f3e3b3';
  sketchCircle(ctx, cx, cy, r, 11);
  ctx.fill();
  ink(ctx, '#7a5a22', 5);
  ctx.stroke();
  ink(ctx, '#8a6a2a', 2);
  sketchCircle(ctx, cx, cy, r - 8, 12);
  ctx.stroke();
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
    const x1 = cx + Math.cos(a) * (r - 16);
    const y1 = cy + Math.sin(a) * (r - 16);
    const x2 = cx + Math.cos(a) * (r - 26);
    const y2 = cy + Math.sin(a) * (r - 26);
    ink(ctx, '#4a3410', i % 3 === 0 ? 3.5 : 2);
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  }
  const total = state.flags.wound ? 0 : state.minutes;
  const hourA = (((total / 60) % 12) / 12) * Math.PI * 2 - Math.PI / 2;
  const minA = ((total % 60) / 60) * Math.PI * 2 - Math.PI / 2;
  ink(ctx, '#2c1e08', 5);
  ctx.beginPath(); ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(hourA) * r * 0.48, cy + Math.sin(hourA) * r * 0.48); ctx.stroke();
  ink(ctx, '#2c1e08', 3.5);
  ctx.beginPath(); ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(minA) * r * 0.72, cy + Math.sin(minA) * r * 0.72); ctx.stroke();
  ctx.fillStyle = '#b98a1e';
  ctx.beginPath(); ctx.arc(cx, cy, 6, 0, Math.PI * 2); ctx.fill();
  // Pendulum swinging below the face.
  const swing = Math.sin(t * 1.6) * 0.22;
  const px = cx + Math.sin(swing) * 52;
  const py = cy + r + 58;
  ink(ctx, '#6a4a12', 3);
  ctx.beginPath(); ctx.moveTo(cx, cy + r - 4); ctx.lineTo(px, py); ctx.stroke();
  ctx.fillStyle = '#d9a92c';
  sketchCircle(ctx, px, py, 15, 21);
  ctx.fill();
  ink(ctx, '#7a5a22', 2.5);
  ctx.stroke();
}

function drawWorkshop(ctx, state, t) {
  // Walls and floor.
  const g = ctx.createLinearGradient(0, TOPBAR_H, 0, FLOOR_Y);
  g.addColorStop(0, '#6b4a2c');
  g.addColorStop(1, '#4a3018');
  ctx.fillStyle = g;
  ctx.fillRect(0, TOPBAR_H, VIEW.w, FLOOR_Y - TOPBAR_H);
  // Warm lamplight pooling from the right.
  const lamp = ctx.createRadialGradient(1020, 180, 20, 1020, 180, 420);
  lamp.addColorStop(0, 'rgba(255, 214, 130, 0.30)');
  lamp.addColorStop(1, 'rgba(255, 214, 130, 0)');
  ctx.fillStyle = lamp;
  ctx.fillRect(0, TOPBAR_H, VIEW.w, FLOOR_Y - TOPBAR_H);
  floorPlanks(ctx, 520, FLOOR_Y, '#7d5a34', '#5a3d1e');
  // Hanging gears on the wall.
  drawGearShape(ctx, 420, 130, 26, 8, '#c9a13b', t * 0.2);
  drawGearShape(ctx, 470, 178, 18, 7, '#a8822e', -t * 0.3);
  drawGearShape(ctx, 900, 120, 22, 8, '#c9a13b', t * 0.15);
  // Door to the garden (left) and stairs to the attic (right).
  drawDoor(ctx, 26, 296, 84, 208, '#3d5a34', 'Garden');
  drawStairs(ctx, 1152, 296, 102, 220);
  // The great clock.
  ctx.fillStyle = '#3a2410';
  sketchRect(ctx, 540, 84, 228, 300, 31);
  ctx.fill();
  ink(ctx, '#241608', 3);
  ctx.stroke();
  drawClockFace(ctx, 654, 226, 82, state, t);
  // Drawer cabinet under the bench.
  ctx.fillStyle = '#8a6238';
  sketchRect(ctx, 168, 372, 158, 118, 41);
  ctx.fill();
  ink(ctx, '#4a3010', 2.5);
  ctx.stroke();
  for (let i = 0; i < 2; i += 1) {
    const dy = 384 + i * 52;
    ctx.fillStyle = state.flags.drawerOpen && i === 0 ? '#5a3a16' : '#a87a48';
    sketchRect(ctx, 180, dy, 134, 42, 42 + i);
    ctx.fill();
    ink(ctx, '#4a3010', 2);
    ctx.stroke();
    ctx.fillStyle = '#e8c268';
    ctx.beginPath(); ctx.arc(247, dy + 21, 5, 0, Math.PI * 2); ctx.fill();
  }
  if (state.flags.drawerOpen) {
    fillText(ctx, 'open', 216, 402, 'italic 13px Georgia, serif', '#f3e3b3');
  }
  // Workbench with tools.
  ctx.fillStyle = '#6e4a26';
  sketchRect(ctx, 150, 490, 220, 16, 51);
  ctx.fill();
  ink(ctx, '#3a2410', 2.5);
  ctx.stroke();
  // Toolbox on the floor.
  ctx.fillStyle = state.flags.hasScrewdriver ? '#9a3a2a' : '#b04a34';
  sketchRect(ctx, 372, 462, 132, 72, 61);
  ctx.fill();
  ink(ctx, '#4a1a10', 2.5);
  ctx.stroke();
  ctx.fillStyle = '#e8c268';
  sketchRect(ctx, 420, 452, 36, 12, 62);
  ctx.fill();
  ink(ctx, '#4a1a10', 2);
  ctx.stroke();
  // Rug and the brass cat.
  ctx.fillStyle = '#7a2e3a';
  sketchRect(ctx, 840, 540, 220, 52, 71);
  ctx.fill();
  ink(ctx, '#4a1a1e', 2);
  ctx.stroke();
  drawCat(ctx, 946, 556, t, state);
  // Dust motes drifting in the lamplight.
  ctx.fillStyle = 'rgba(255, 230, 170, 0.5)';
  for (let i = 0; i < 14; i += 1) {
    const mx = 700 + ((i * 89 + t * 12) % 480);
    const my = 120 + ((i * 53) % 380);
    ctx.globalAlpha = 0.18 + ((i * 7) % 10) / 40;
    ctx.beginPath(); ctx.arc(mx, my, 1.6, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawDoor(ctx, x, y, w, h, color, sign) {
  ctx.fillStyle = color;
  sketchRect(ctx, x, y, w, h, 81);
  ctx.fill();
  ink(ctx, '#1e2e1a', 3);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + w / 2, y, w / 2, Math.PI, 0);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.stroke();
  ink(ctx, '#24361f', 2);
  ctx.beginPath(); ctx.moveTo(x + 12, y + 14); ctx.lineTo(x + 12, y + h - 8); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + w - 12, y + 14); ctx.lineTo(x + w - 12, y + h - 8); ctx.stroke();
  ctx.fillStyle = '#e8c268';
  ctx.beginPath(); ctx.arc(x + w - 22, y + h / 2, 5, 0, Math.PI * 2); ctx.fill();
  fillText(ctx, sign, x + w / 2, y + h + 20, '12px Georgia, serif', '#e8d9b0', 'center');
}

function drawStairs(ctx, x, y, w, h) {
  ctx.fillStyle = '#5a4026';
  for (let i = 0; i < 6; i += 1) {
    const sy = y + h - (i + 1) * (h / 6);
    sketchRect(ctx, x + i * 6, sy, w - i * 6, h / 6, 90 + i);
    ctx.fill();
    ink(ctx, '#33220e', 2);
    ctx.stroke();
  }
  fillText(ctx, 'Attic', x + w / 2, y + h + 20, '12px Georgia, serif', '#e8d9b0', 'center');
}

function drawGearShape(ctx, cx, cy, r, teeth, color, rot) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < teeth * 2; i += 1) {
    const a = (i / (teeth * 2)) * Math.PI * 2;
    const rr = i % 2 === 0 ? r : r * 0.78;
    const px = Math.cos(a) * rr;
    const py = Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ink(ctx, '#6a4a12', 2);
  ctx.stroke();
  ctx.fillStyle = '#f3e3b3';
  ctx.beginPath(); ctx.arc(0, 0, r * 0.3, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawCat(ctx, x, y, t, state) {
  const breathe = Math.sin(t * 1.8) * 2;
  // Curled body.
  ctx.fillStyle = '#c9a13b';
  ctx.beginPath();
  ctx.ellipse(x, y - 6 + breathe * 0.4, 52, 26, 0, 0, Math.PI * 2);
  ctx.fill();
  ink(ctx, '#7a5a22', 2.5);
  ctx.stroke();
  // Head, ears, tail.
  ctx.fillStyle = '#d9b84a';
  sketchCircle(ctx, x - 42, y - 26, 20, 101);
  ctx.fill();
  ink(ctx, '#7a5a22', 2.5);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - 58, y - 40); ctx.lineTo(x - 54, y - 58); ctx.lineTo(x - 44, y - 42); ctx.closePath();
  ctx.fillStyle = '#d9b84a'; ctx.fill(); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - 32, y - 42); ctx.lineTo(x - 28, y - 60); ctx.lineTo(x - 20, y - 42); ctx.closePath();
  ctx.fill(); ctx.stroke();
  // Closed, contented eyes.
  ink(ctx, '#4a3410', 2);
  ctx.beginPath(); ctx.moveTo(x - 52, y - 28); ctx.quadraticCurveTo(x - 48, y - 24, x - 44, y - 28); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x - 38, y - 28); ctx.quadraticCurveTo(x - 34, y - 24, x - 30, y - 28); ctx.stroke();
  // Tail curling around the body.
  ink(ctx, '#7a5a22', 4);
  ctx.beginPath();
  ctx.moveTo(x + 48, y - 2);
  ctx.quadraticCurveTo(x + 74, y + 2, x + 66, y - 22 + Math.sin(t * 1.2) * 3);
  ctx.stroke();
  // Brass whiskers.
  ink(ctx, '#f3e3b3', 1.2);
  ctx.beginPath(); ctx.moveTo(x - 58, y - 20); ctx.lineTo(x - 74, y - 24); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x - 58, y - 16); ctx.lineTo(x - 74, y - 14); ctx.stroke();
  if (state.hover === 'tock') {
    fillText(ctx, 'mrrp.', x, y - 66, 'italic 14px Georgia, serif', '#f3e3b3', 'center');
  }
}

function drawGarden(ctx, state, t) {
  nightSky(ctx, 1120, 130);
  // Hedge along the back.
  ctx.fillStyle = '#24401f';
  sketchRect(ctx, 0, 470, VIEW.w, 60, 111);
  ctx.fill();
  ctx.fillStyle = '#2e5230';
  for (let i = 0; i < 26; i += 1) {
    const hx = 10 + i * 50;
    sketchCircle(ctx, hx, 472, 26, 112 + i);
    ctx.fill();
  }
  // Grass.
  const g = ctx.createLinearGradient(0, 500, 0, FLOOR_Y);
  g.addColorStop(0, '#33512e');
  g.addColorStop(1, '#1f3a20');
  ctx.fillStyle = g;
  ctx.fillRect(0, 500, VIEW.w, FLOOR_Y - 500);
  // Stone path.
  ctx.fillStyle = '#8d8578';
  ctx.beginPath();
  ctx.moveTo(40, FLOOR_Y);
  ctx.lineTo(180, 500);
  ctx.lineTo(420, 500);
  ctx.lineTo(560, FLOOR_Y);
  ctx.closePath();
  ctx.fill();
  ink(ctx, '#5a5348', 2);
  ctx.stroke();
  drawDoor(ctx, 26, 296, 84, 208, '#3d4a34', 'Workshop');
  // Rose bush.
  ctx.fillStyle = '#2e5230';
  sketchCircle(ctx, 370, 430, 66, 121);
  ctx.fill();
  sketchCircle(ctx, 320, 460, 44, 122);
  ctx.fill();
  sketchCircle(ctx, 420, 462, 44, 123);
  ctx.fill();
  ink(ctx, '#1d3a1c', 2.5);
  ctx.stroke();
  if (!state.flags.hasRose) {
    for (const [rx, ry, rr] of [[340, 410, 12], [380, 396, 13], [412, 424, 11], [356, 446, 10]]) {
      ctx.fillStyle = '#c23a4a';
      sketchCircle(ctx, rx, ry, rr, rx);
      ctx.fill();
      ink(ctx, '#7a1e2c', 2);
      ctx.stroke();
      ctx.fillStyle = '#e86a7a';
      ctx.beginPath(); ctx.arc(rx - 3, ry - 3, rr * 0.35, 0, Math.PI * 2); ctx.fill();
    }
  } else if (!state.flags.hasSmallKey) {
    // Something glints where the rose grew.
    ctx.fillStyle = '#ffe9a8';
    const tw = 0.5 + 0.5 * Math.sin(t * 4);
    ctx.globalAlpha = 0.5 + tw * 0.5;
    ctx.beginPath();
    ctx.moveTo(370, 436); ctx.lineTo(378, 452); ctx.lineTo(370, 468); ctx.lineTo(362, 452);
    ctx.closePath(); ctx.fill();
    ctx.globalAlpha = 1;
  }
  // Birdhouse on its post.
  ctx.fillStyle = '#6e4a26';
  sketchRect(ctx, 806, 300, 16, 200, 131);
  ctx.fill();
  ink(ctx, '#3a2410', 2.5);
  ctx.stroke();
  ctx.fillStyle = '#a87a48';
  ctx.beginPath();
  ctx.moveTo(748, 238); ctx.lineTo(814, 168); ctx.lineTo(880, 238); ctx.closePath();
  ctx.fill();
  ink(ctx, '#4a3010', 2.5);
  ctx.stroke();
  ctx.fillStyle = '#8a6238';
  sketchRect(ctx, 762, 238, 104, 68, 132);
  ctx.fill();
  ink(ctx, '#4a3010', 2.5);
  ctx.stroke();
  ctx.fillStyle = '#1e1408';
  ctx.beginPath(); ctx.arc(814, 268, 13, 0, Math.PI * 2); ctx.fill();
  if (state.flags.birdhouseOpen) {
    fillText(ctx, 'open', 814, 326, 'italic 13px Georgia, serif', '#f3e3b3', 'center');
  } else {
    ctx.fillStyle = '#e8c268';
    ctx.beginPath(); ctx.arc(800, 250, 2.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(828, 250, 2.5, 0, Math.PI * 2); ctx.fill();
  }
  // Fountain.
  ctx.fillStyle = '#7d7468';
  ctx.beginPath();
  ctx.ellipse(1066, 478, 96, 26, 0, 0, Math.PI * 2);
  ctx.fill();
  ink(ctx, '#4a443c', 2.5);
  ctx.stroke();
  ctx.fillStyle = '#4a6a8a';
  ctx.beginPath();
  ctx.ellipse(1066, 474, 82, 19, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(220, 235, 255, 0.35)';
  ctx.beginPath();
  ctx.ellipse(1066, 472, 60, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8d8578';
  sketchRect(ctx, 1052, 400, 28, 76, 141);
  ctx.fill();
  ink(ctx, '#4a443c', 2);
  ctx.stroke();
  // A stone fish on top, mid-spout.
  ctx.fillStyle = '#9a9082';
  ctx.beginPath();
  ctx.ellipse(1066, 392, 16, 9, -0.3, 0, Math.PI * 2);
  ctx.fill();
  ink(ctx, '#4a443c', 2);
  ctx.stroke();
  // Fireflies.
  ctx.fillStyle = '#d8f79a';
  for (let i = 0; i < 10; i += 1) {
    const fx = 500 + ((i * 137 + t * 18) % 640);
    const fy = 380 + ((i * 71 + Math.sin(t + i) * 22) % 130);
    ctx.globalAlpha = 0.25 + 0.55 * Math.abs(Math.sin(t * 2 + i));
    ctx.beginPath(); ctx.arc(fx, fy, 2.4, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawAttic(ctx, state, t) {
  // Slanted roof and beams.
  const g = ctx.createLinearGradient(0, TOPBAR_H, 0, FLOOR_Y);
  g.addColorStop(0, '#3a2a1c');
  g.addColorStop(1, '#241a10');
  ctx.fillStyle = g;
  ctx.fillRect(0, TOPBAR_H, VIEW.w, FLOOR_Y - TOPBAR_H);
  ctx.fillStyle = '#4a3520';
  ctx.beginPath();
  ctx.moveTo(0, TOPBAR_H); ctx.lineTo(640, 300); ctx.lineTo(1280, TOPBAR_H); ctx.lineTo(1280, 120); ctx.lineTo(640, 360); ctx.lineTo(0, 120);
  ctx.closePath();
  ctx.fill();
  ink(ctx, '#1e1408', 3);
  ctx.stroke();
  floorPlanks(ctx, 520, FLOOR_Y, '#5a4026', '#33220e');
  // Moonlight shaft from the round window.
  const beam = ctx.createLinearGradient(226, 160, 500, 560);
  beam.addColorStop(0, 'rgba(200, 215, 255, 0.20)');
  beam.addColorStop(1, 'rgba(200, 215, 255, 0)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(160, 180); ctx.lineTo(300, 180); ctx.lineTo(560, FLOOR_Y); ctx.lineTo(300, FLOOR_Y);
  ctx.closePath();
  ctx.fill();
  // Round window with the moon.
  ctx.fillStyle = '#1c2340';
  sketchCircle(ctx, 226, 225, 84, 151);
  ctx.fill();
  ink(ctx, '#8a6a3a', 6);
  ctx.stroke();
  ctx.fillStyle = '#f7e8b0';
  sketchCircle(ctx, 246, 205, 26, 152);
  ctx.fill();
  ink(ctx, '#8a6a3a', 2.5);
  ctx.beginPath(); ctx.moveTo(226, 141); ctx.lineTo(226, 309); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(142, 225); ctx.lineTo(310, 225); ctx.stroke();
  drawStairs(ctx, 1152, 296, 102, 220);
  fillText(ctx, 'Down', 1203, 536, '12px Georgia, serif', '#e8d9b0', 'center');
  // The master's desk.
  ctx.fillStyle = '#6e4a26';
  sketchRect(ctx, 412, 430, 228, 70, 161);
  ctx.fill();
  ink(ctx, '#33220e', 2.5);
  ctx.stroke();
  ctx.fillStyle = '#8a6238';
  sketchRect(ctx, 430, 352, 192, 80, 162);
  ctx.fill();
  ink(ctx, '#33220e', 2.5);
  ctx.stroke();
  ctx.fillStyle = state.flags.deskOpen ? '#3a2410' : '#a87a48';
  sketchRect(ctx, 452, 372, 148, 42, 163);
  ctx.fill();
  ink(ctx, '#33220e', 2);
  ctx.stroke();
  ctx.fillStyle = '#e8c268';
  ctx.beginPath(); ctx.arc(526, 393, 5, 0, Math.PI * 2); ctx.fill();
  // Candle, inkwell and papers on the desk.
  ctx.fillStyle = '#f3e3b3';
  sketchRect(ctx, 580, 340, 12, 34, 164);
  ctx.fill();
  ctx.fillStyle = '#ffb84a';
  ctx.beginPath();
  ctx.ellipse(586, 332, 5, 8 + Math.sin(t * 9) * 1.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e8e0c8';
  ctx.save();
  ctx.translate(452, 346);
  ctx.rotate(-0.06);
  sketchRect(ctx, 0, 0, 60, 40, 165);
  ctx.fill();
  ctx.restore();
  ink(ctx, '#4a3410', 1.5);
  ctx.beginPath(); ctx.moveTo(458, 356); ctx.lineTo(506, 354); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(458, 368); ctx.lineTo(500, 366); ctx.stroke();
  // The old trunk.
  ctx.fillStyle = '#5a3a1c';
  sketchRect(ctx, 852, 452, 156, 96, 171);
  ctx.fill();
  ink(ctx, '#2a1a08', 3);
  ctx.stroke();
  ctx.fillStyle = '#8a6a3a';
  sketchRect(ctx, 852, 488, 156, 12, 172);
  ctx.fill();
  ctx.fillStyle = '#e8c268';
  sketchRect(ctx, 918, 492, 24, 18, 173);
  ctx.fill();
  // Cobwebs in the corners.
  ink(ctx, 'rgba(230, 230, 220, 0.5)', 1.2);
  for (let i = 0; i < 4; i += 1) {
    ctx.beginPath();
    ctx.moveTo(0, TOPBAR_H + i * 26);
    ctx.quadraticCurveTo(40 + i * 8, TOPBAR_H + 30 + i * 18, 90 + i * 10, TOPBAR_H + 8 + i * 8);
    ctx.stroke();
  }
  // Dust motes in the moonbeam.
  ctx.fillStyle = 'rgba(210, 225, 255, 0.55)';
  for (let i = 0; i < 10; i += 1) {
    const mx = 240 + ((i * 67 + t * 8) % 260);
    const my = 200 + ((i * 89) % 330);
    ctx.globalAlpha = 0.2 + ((i * 11) % 10) / 30;
    ctx.beginPath(); ctx.arc(mx, my, 1.5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/** Pip, the apprentice: cap, apron, and a determined little walk. */
function drawPip(ctx, state, t) {
  const pip = state.pip;
  const bob = pip.walking ? Math.abs(Math.sin(pip.bob)) * 4 : Math.sin(t * 2) * 1.2;
  const x = pip.x;
  const y = FLOOR_Y - bob;
  const f = pip.facing;
  // Shadow.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.beginPath();
  ctx.ellipse(x, FLOOR_Y + 4, 26, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  // Legs.
  const legSwing = pip.walking ? Math.sin(pip.bob) * 9 : 0;
  ink(ctx, '#3a2a1c', 5);
  ctx.beginPath(); ctx.moveTo(x - 6, y - 34); ctx.lineTo(x - 10 + legSwing, y); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + 6, y - 34); ctx.lineTo(x + 10 - legSwing, y); ctx.stroke();
  // Apron body.
  ctx.fillStyle = '#4a6a8a';
  ctx.beginPath();
  ctx.moveTo(x - 15, y - 66);
  ctx.quadraticCurveTo(x - 18, y - 30, x - 12, y - 30);
  ctx.lineTo(x + 12, y - 30);
  ctx.quadraticCurveTo(x + 18, y - 30, x + 15, y - 66);
  ctx.closePath();
  ctx.fill();
  ink(ctx, '#24344a', 2);
  ctx.stroke();
  // Shirt sleeves and arms.
  ctx.fillStyle = '#e8ddc0';
  ctx.beginPath(); ctx.arc(x - 16, y - 56, 7, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(x + 16, y - 56, 7, 0, Math.PI * 2); ctx.fill();
  // Head.
  ctx.fillStyle = '#f3c9a0';
  sketchCircle(ctx, x, y - 78, 15, 181);
  ctx.fill();
  ink(ctx, '#7a4a28', 2);
  ctx.stroke();
  // Cap.
  ctx.fillStyle = '#7a2e3a';
  ctx.beginPath();
  ctx.arc(x, y - 82, 15, Math.PI, 0);
  ctx.fill();
  ink(ctx, '#4a1a20', 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x + f * 4, y - 90);
  ctx.lineTo(x + f * 20, y - 86);
  ctx.lineTo(x + f * 4, y - 82);
  ctx.closePath();
  ctx.fillStyle = '#7a2e3a';
  ctx.fill();
  ctx.stroke();
  // Eyes looking where he walks.
  ctx.fillStyle = '#241608';
  ctx.beginPath(); ctx.arc(x + f * 5 - 4, y - 78, 1.8, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(x + f * 5 + 4, y - 78, 1.8, 0, Math.PI * 2); ctx.fill();
  // A small brass pocket watch chain.
  ink(ctx, '#d9a92c', 1.6);
  ctx.beginPath();
  ctx.moveTo(x - 8, y - 62);
  ctx.quadraticCurveTo(x - 2, y - 50, x + 8, y - 58);
  ctx.stroke();
}

/** The little drawings in the inventory strip. */
export function drawItemIcon(ctx, id, cx, cy, s = 1) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(s, s);
  switch (id) {
    case 'rose': {
      ink(ctx, '#2e5230', 3);
      ctx.beginPath(); ctx.moveTo(0, 16); ctx.quadraticCurveTo(4, 2, 0, -6); ctx.stroke();
      ctx.fillStyle = '#c23a4a';
      sketchCircle(ctx, 0, -12, 11, 201);
      ctx.fill();
      ink(ctx, '#7a1e2c', 2);
      ctx.stroke();
      ctx.fillStyle = '#e86a7a';
      ctx.beginPath(); ctx.arc(-3, -15, 4, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'smallKey':
    case 'rustyKey':
    case 'windingKey': {
      const rusty = id === 'rustyKey';
      const brass = rusty ? '#8a5a2a' : '#d9a92c';
      ink(ctx, rusty ? '#5a3a16' : '#7a5a22', 2);
      ctx.fillStyle = brass;
      ctx.beginPath(); ctx.arc(-8, -8, 8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#f3e3b3';
      ctx.beginPath(); ctx.arc(-8, -8, 3.4, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-2, -4); ctx.lineTo(16, 10); ctx.lineTo(11, 15); ctx.lineTo(-6, 2);
      ctx.closePath();
      ctx.fillStyle = brass; ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(10, 4); ctx.lineTo(15, 9); ctx.lineTo(11, 13); ctx.lineTo(6, 8); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(14, 8); ctx.lineTo(19, 13); ctx.lineTo(15, 17); ctx.lineTo(10, 12); ctx.closePath(); ctx.fill();
      if (id === 'windingKey') {
        ink(ctx, '#d9a92c', 2);
        ctx.beginPath(); ctx.moveTo(-14, -14); ctx.lineTo(-22, -20); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-14, -14); ctx.lineTo(-20, -8); ctx.stroke();
      }
      break;
    }
    case 'oilCan': {
      ctx.fillStyle = '#c9a13b';
      sketchRect(ctx, -12, -6, 22, 18, 211);
      ctx.fill();
      ink(ctx, '#7a5a22', 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(10, -2); ctx.lineTo(20, -14); ctx.lineTo(24, -12); ctx.lineTo(14, 2);
      ctx.closePath();
      ctx.fillStyle = '#c9a13b'; ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#e8c268';
      sketchRect(ctx, -4, -12, 8, 7, 212);
      ctx.fill();
      ink(ctx, '#7a5a22', 1.5);
      ctx.stroke();
      break;
    }
    case 'screwdriver': {
      ctx.save();
      ctx.rotate(-0.6);
      ctx.fillStyle = '#7a2e3a';
      sketchRect(ctx, -14, -4, 14, 8, 221);
      ctx.fill();
      ink(ctx, '#4a1a20', 2);
      ctx.stroke();
      ctx.fillStyle = '#c9ccd4';
      sketchRect(ctx, 0, -2.5, 18, 5, 222);
      ctx.fill();
      ink(ctx, '#6a6e78', 1.5);
      ctx.stroke();
      ctx.restore();
      break;
    }
    case 'gear': {
      drawGearShape(ctx, 0, 0, 14, 8, '#d9a92c', 0.4);
      break;
    }
    case 'letter': {
      ctx.fillStyle = '#f3ead0';
      sketchRect(ctx, -14, -10, 28, 20, 231);
      ctx.fill();
      ink(ctx, '#8a6a3a', 2);
      ctx.stroke();
      ink(ctx, '#7a2e3a', 2);
      ctx.beginPath(); ctx.moveTo(-14, -10); ctx.lineTo(0, 2); ctx.lineTo(14, -10); ctx.stroke();
      ctx.fillStyle = '#7a2e3a';
      ctx.beginPath(); ctx.arc(0, 1, 3, 0, Math.PI * 2); ctx.fill();
      break;
    }
    default:
      break;
  }
  ctx.restore();
}

function drawTopBar(ctx, state) {
  ctx.fillStyle = '#1e150c';
  ctx.fillRect(0, 0, VIEW.w, TOPBAR_H);
  ctx.fillStyle = '#2c2012';
  ctx.fillRect(0, TOPBAR_H - 4, VIEW.w, 4);
  fillText(ctx, '◷  ' + objective(state), 16, 29, '17px Georgia, serif', '#f3e3b3');
  fillText(ctx, clockText(state), 1010, 29, 'bold 18px Georgia, serif', '#ffe9a8', 'right');
  for (const key of ['mute', 'restart']) {
    const b = BUTTONS[key];
    const hovered = state.hover === `btn:${key}`;
    ctx.fillStyle = hovered ? '#5a4026' : '#3a2c18';
    sketchRect(ctx, b.x, b.y, b.w, b.h, 240 + b.x);
    ctx.fill();
    ink(ctx, '#8a6a3a', 1.5);
    ctx.stroke();
    const label = key === 'mute' ? (state.muted ? '🔇 Muted' : '♪ Sound') : '↺ Restart';
    fillText(ctx, label, b.x + b.w / 2, b.y + 20, '13px Georgia, serif', '#f3e3b3', 'center');
  }
  const scene = SCENES[state.scene];
  fillText(ctx, scene.name, 16, TOPBAR_H + 26, 'italic 15px Georgia, serif', 'rgba(243, 227, 179, 0.85)');
}

function drawDialogueBar(ctx, state) {
  ctx.fillStyle = '#241a10';
  ctx.fillRect(0, DIALOGUE_Y, VIEW.w, INVENTORY_Y - DIALOGUE_Y);
  ctx.fillStyle = '#f3e3b3';
  ctx.globalAlpha = 0.12;
  ctx.fillRect(0, DIALOGUE_Y, VIEW.w, 2);
  ctx.globalAlpha = 1;
  // Title and ending screens paint their own text over this bar; keep it bare there.
  if (state.screen !== 'play') return;
  const text = state.dialogueShown || (state.dialogueDone && state.dialogue.length === 0 ? 'Click a glowing spot to explore. Tock the cat always has a hint.' : '');
  fillText(ctx, text, 24, DIALOGUE_Y + 34, '18px Georgia, serif', '#f3e3b3');
  if (!state.dialogueDone) {
    fillText(ctx, '▸', VIEW.w - 30, DIALOGUE_Y + 34, '16px Georgia, serif', '#c9a13b', 'center');
  } else if (state.dialogue.length > 0) {
    fillText(ctx, '▼ click for more', VIEW.w - 90, DIALOGUE_Y + 34, '13px Georgia, serif', '#c9a13b', 'center');
  }
}

function drawInventory(ctx, state) {
  ctx.fillStyle = '#1e150c';
  ctx.fillRect(0, INVENTORY_Y, VIEW.w, VIEW.h - INVENTORY_Y);
  fillText(ctx, 'Inventory', 16, INVENTORY_Y + 38, 'bold 15px Georgia, serif', '#c9a13b');
  const slots = 8;
  const slotW = 56;
  const startX = 120;
  for (let i = 0; i < slots; i += 1) {
    const x = startX + i * (slotW + 8);
    const y = INVENTORY_Y + 6;
    const item = state.inventory[i];
    const selected = item && state.selected === item;
    ctx.fillStyle = selected ? '#5a4026' : '#2c2012';
    sketchRect(ctx, x, y, slotW, 48, 250 + i);
    ctx.fill();
    ink(ctx, selected ? '#ffe9a8' : '#8a6a3a', selected ? 3 : 1.5);
    ctx.stroke();
    if (item) {
      drawItemIcon(ctx, item, x + slotW / 2, y + 24, 0.95);
      if (state.hover === `inv:${item}`) {
        fillText(ctx, ITEMS[item].name, x + slotW / 2, y - 4, '12px Georgia, serif', '#ffe9a8', 'center');
      }
    }
  }
  if (state.selected) {
    fillText(ctx, `${ITEMS[state.selected].name} — click another item to combine, or click a spot to use it.`, 620, INVENTORY_Y + 38, '14px Georgia, serif', '#ffe9a8');
  } else if (state.inventory.length >= 2) {
    fillText(ctx, 'Tip: click an item, then click another to combine them.', 620, INVENTORY_Y + 38, '13px Georgia, serif', 'rgba(243, 227, 179, 0.6)');
  }
}

function drawHotspotGlow(ctx, state, t) {
  if (!state.hover || !state.hover.startsWith('hs:')) return;
  const id = state.hover.slice(3);
  const hs = SCENES[state.scene].hotspots.find((h) => h.id === id);
  if (!hs) return;
  const pulse = 0.45 + 0.25 * Math.sin(t * 5);
  ctx.save();
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#ffe9a8';
  sketchRect(ctx, hs.x - 4, hs.y - 4, hs.w + 8, hs.h + 8, 260);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.setLineDash([8, 6]);
  ink(ctx, '#ffe9a8', 2.5);
  sketchRect(ctx, hs.x - 4, hs.y - 4, hs.w + 8, hs.h + 8, 261);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
  // Label tag near the mouse.
  const label = hs.label;
  ctx.font = '14px Georgia, serif';
  const tw = ctx.measureText(label).width;
  const lx = Math.max(8, Math.min(VIEW.w - tw - 28, state.mouse.x + 14));
  const ly = Math.max(TOPBAR_H + 8, state.mouse.y - 28);
  ctx.fillStyle = 'rgba(30, 21, 12, 0.92)';
  sketchRect(ctx, lx, ly, tw + 20, 24, 262);
  ctx.fill();
  ink(ctx, '#c9a13b', 1.5);
  ctx.stroke();
  fillText(ctx, label, lx + 10, ly + 17, '14px Georgia, serif', '#ffe9a8');
}

function drawTitle(ctx, state, t) {
  ctx.fillStyle = 'rgba(12, 8, 5, 0.82)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  const sway = Math.sin(t * 0.8) * 4;
  drawGearShape(ctx, 640 + sway, 150, 46, 10, '#c9a13b', t * 0.1);
  drawGearShape(ctx, 726, 186, 28, 8, '#a8822e', -t * 0.15);
  drawGearShape(ctx, 554, 186, 28, 8, '#a8822e', -t * 0.12);
  fillText(ctx, "The Clockmaker's", 640, 300, 'bold 64px Georgia, serif', '#f3e3b3', 'center');
  fillText(ctx, 'Last Letter', 640, 372, 'bold 64px Georgia, serif', '#ffe9a8', 'center');
  ink(ctx, '#c9a13b', 2);
  ctx.beginPath(); ctx.moveTo(440, 396); ctx.lineTo(840, 396); ctx.stroke();
  fillText(ctx, 'Pip the apprentice must wind the great clock before midnight.', 640, 436, 'italic 20px Georgia, serif', '#e8d9b0', 'center');
  fillText(ctx, 'Three rooms. One brass cat. A letter waiting for twelve bells.', 640, 468, 'italic 20px Georgia, serif', '#e8d9b0', 'center');
  const blink = 0.6 + 0.4 * Math.sin(t * 3);
  ctx.globalAlpha = blink;
  fillText(ctx, '— Click to begin —', 640, 548, 'bold 24px Georgia, serif', '#ffe9a8', 'center');
  ctx.globalAlpha = 1;
  fillText(ctx, 'Click glowing spots to walk and explore  •  Click items to pick them up, combine them, and use them', 640, 600, '15px Georgia, serif', 'rgba(243, 227, 179, 0.75)', 'center');
  fillText(ctx, 'M mute  •  R restart  •  Arrow keys walk Pip', 640, 628, '14px Georgia, serif', 'rgba(243, 227, 179, 0.55)', 'center');
}

function drawEnd(ctx, state, t) {
  ctx.fillStyle = 'rgba(12, 8, 5, 0.86)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  fillText(ctx, 'Midnight.', 640, 130, 'bold 54px Georgia, serif', '#ffe9a8', 'center');
  fillText(ctx, 'The great clock ticks on — and the town keeps its minutes.', 640, 176, 'italic 20px Georgia, serif', '#e8d9b0', 'center');
  // The letter itself.
  ctx.fillStyle = '#f3ead0';
  sketchRect(ctx, 330, 206, 620, 312, 270);
  ctx.fill();
  ink(ctx, '#8a6a3a', 2.5);
  ctx.stroke();
  LETTER_TEXT.forEach((line, i) => {
    fillText(ctx, line, 640, 256 + i * 36, i === 0 || i === LETTER_TEXT.length - 1 ? 'italic 18px Georgia, serif' : '18px Georgia, serif', '#3a2a14', 'center');
  });
  drawItemIcon(ctx, 'letter', 640, 486, 1.4);
  const blink = 0.6 + 0.4 * Math.sin(t * 3);
  ctx.globalAlpha = blink;
  fillText(ctx, '— Click to play again —', 640, 580, 'bold 22px Georgia, serif', '#ffe9a8', 'center');
  ctx.globalAlpha = 1;
  fillText(ctx, 'Thank you for playing The Clockmaker’s Last Letter.', 640, 620, '15px Georgia, serif', 'rgba(243, 227, 179, 0.7)', 'center');
}

/** Paint one frame. `t` is seconds since the page loaded. */
export function render(ctx, state, t) {
  ctx.clearRect(0, 0, VIEW.w, VIEW.h);
  if (state.scene === 'workshop') drawWorkshop(ctx, state, t);
  else if (state.scene === 'garden') drawGarden(ctx, state, t);
  else drawAttic(ctx, state, t);
  drawHotspotGlow(ctx, state, t);
  drawPip(ctx, state, t);
  drawTopBar(ctx, state);
  drawDialogueBar(ctx, state);
  drawInventory(ctx, state);
  if (state.screen === 'title') drawTitle(ctx, state, t);
  else if (state.screen === 'end') drawEnd(ctx, state, t);
}
