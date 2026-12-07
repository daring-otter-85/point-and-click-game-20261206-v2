// Bootstrap and input for The Clockmaker's Last Letter.
// Owns the game loop, mouse/keyboard input, screen flow (title → play → end)
// and the small debug surface the play-test drives (window.__game).

import { DIALOGUE_Y, INVENTORY_Y, INTRO_LINES, SCENES, VIEW } from './data.js';
import { SoundBank, SOUND } from './audio.js';
import { BUTTONS, render } from './render.js';
import {
  activateHotspot, advanceTime, currentHotspots, freshState, giveItem,
  hasItem, pokeDialogue, say, stepWalk, summary, tickDialogue,
  tryCombine, useSelectedOn, walkTo,
} from './state.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');
const ctx = canvas.getContext('2d');

const state = freshState();
const sounds = new SoundBank();
let lastTs = 0;
let started = false;

function announce() {
  statusEl.textContent = summary(state);
}

/** Convert a pointer event to logical canvas coordinates (1280x720 space). */
function toLogical(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * VIEW.w,
    y: ((event.clientY - rect.top) / rect.height) * VIEW.h,
  };
}

function hitButton(p) {
  for (const key of ['mute', 'restart']) {
    const b = BUTTONS[key];
    if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) return key;
  }
  return null;
}

function hitHotspot(p) {
  for (const hs of currentHotspots(state)) {
    if (p.x >= hs.x && p.x <= hs.x + hs.w && p.y >= hs.y && p.y <= hs.y + hs.h) return hs;
  }
  return null;
}

function hitInventory(p) {
  if (p.y < INVENTORY_Y + 6 || p.y > INVENTORY_Y + 54) return null;
  const startX = 120;
  for (let i = 0; i < 8; i += 1) {
    const x = startX + i * 64;
    if (p.x >= x && p.x <= x + 56 && state.inventory[i]) return state.inventory[i];
  }
  return null;
}

function inDialogueBar(p) {
  return p.y >= DIALOGUE_Y && p.y < INVENTORY_Y;
}

function playSound(name, arg) {
  sounds.play(name, arg);
}

function restart() {
  const muted = state.muted;
  const fresh = freshState();
  fresh.muted = muted;
  Object.keys(state).forEach((k) => { delete state[k]; });
  Object.assign(state, fresh);
  state.screen = 'play';
  state.startedAt = Date.now();
  say(state, INTRO_LINES);
  announce();
}

function beginGame() {
  state.screen = 'play';
  state.startedAt = Date.now();
  sounds.ensure();
  sounds.startTickTock();
  say(state, INTRO_LINES);
  playSound(SOUND.CHIME);
  announce();
}

function finishWin() {
  if (state.screen === 'end') return;
  state.screen = 'end';
  if (!state.flags.bellsRung) {
    state.flags.bellsRung = true;
    sounds.midnightBells(12);
  }
  playSound(SOUND.SUCCESS);
  announce();
}

function afterAction(soundKey) {
  if (soundKey === 'win') {
    // The clock is wound: ring the twelve bells now, let Pip read the
    // closing lines, and the frame loop lifts the ending screen once
    // the dialogue has drained.
    state.flags.bellsRung = true;
    sounds.midnightBells(12);
    playSound(SOUND.SUCCESS);
    announce();
    return;
  }
  if (soundKey) playSound(soundKey);
  announce();
}

function clickHotspot(hs) {
  const selected = state.selected;
  walkTo(state, hs.walkTo, () => {
    if (hs.kind === 'exit') {
      playSound(SOUND.STEP);
      state.scene = hs.to;
      state.pip.x = hs.to === 'workshop' ? 200 : hs.to === 'garden' ? 200 : 1060;
      state.pip.facing = hs.to === 'attic' ? -1 : 1;
      state.selected = null;
      advanceTime(state, 5);
      say(state, SCENES[hs.to].blurb);
      announce();
      return;
    }
    if (selected) {
      const res = useSelectedOn(state, hs);
      if (res === 'delegate') {
        afterAction(activateHotspot(state, hs));
      } else if (res === 'error') {
        playSound(SOUND.ERROR);
      }
      announce();
      return;
    }
    afterAction(activateHotspot(state, hs));
  });
  playSound(SOUND.CLICK);
}

function clickInventory(item) {
  sounds.ensure();
  if (state.selected === item) {
    state.selected = null;
    playSound(SOUND.CLICK);
    return;
  }
  if (state.selected) {
    const other = state.selected;
    if (tryCombine(state, other, item)) {
      playSound(SOUND.SUCCESS);
      state.selected = null;
    } else {
      say(state, `Those two don't fit together — the ${other} and the ${item} just don't go.`);
      playSound(SOUND.ERROR);
      state.selected = null;
    }
    announce();
    return;
  }
  state.selected = item;
  playSound(SOUND.CLICK);
  announce();
}

function onPointerDown(event) {
  sounds.ensure();
  const p = toLogical(event);
  state.mouse = { x: p.x, y: p.y, inside: true };
  if (state.screen === 'title') {
    beginGame();
    return;
  }
  if (state.screen === 'end') {
    restart();
    return;
  }
  const btn = hitButton(p);
  if (btn === 'mute') {
    state.muted = !state.muted;
    sounds.setMuted(state.muted);
    playSound(SOUND.CLICK);
    announce();
    return;
  }
  if (btn === 'restart') {
    restart();
    return;
  }
  if (inDialogueBar(p)) {
    if (pokeDialogue(state)) playSound(SOUND.CLICK);
    // If the win lines have all been read, show the ending.
    if (state.flags.won && state.dialogue.length === 0 && state.dialogueDone) finishWin();
    announce();
    return;
  }
  const item = hitInventory(p);
  if (item) {
    clickInventory(item);
    return;
  }
  const hs = hitHotspot(p);
  if (hs) {
    clickHotspot(hs);
    return;
  }
  // Clicked open floor: just walk there.
  if (p.y > 46 && p.y < 600) {
    walkTo(state, p.x, null);
    playSound(SOUND.STEP);
  }
}

function onPointerMove(event) {
  const p = toLogical(event);
  state.mouse = { x: p.x, y: p.y, inside: true };
  if (state.screen !== 'play') {
    state.hover = null;
    return;
  }
  const btn = hitButton(p);
  if (btn) {
    state.hover = `btn:${btn}`;
    return;
  }
  const item = hitInventory(p);
  if (item) {
    state.hover = `inv:${item}`;
    return;
  }
  const hs = hitHotspot(p);
  state.hover = hs ? `hs:${hs.id}` : null;
  canvas.style.cursor = hs || item || btn ? 'pointer' : 'default';
}

function onKeyDown(event) {
  if (event.key === 'm' || event.key === 'M') {
    state.muted = !state.muted;
    sounds.setMuted(state.muted);
    announce();
    return;
  }
  if (event.key === 'r' || event.key === 'R') {
    if (state.screen === 'play') restart();
    return;
  }
  if (state.screen === 'title' && (event.key === 'Enter' || event.key === ' ')) {
    beginGame();
    return;
  }
  if (state.screen === 'end' && (event.key === 'Enter' || event.key === ' ')) {
    restart();
    return;
  }
  if (state.screen !== 'play') return;
  if (event.key === 'ArrowLeft' || event.key === 'a') {
    walkTo(state, Math.max(70, state.pip.x - 120), null);
    event.preventDefault();
  } else if (event.key === 'ArrowRight' || event.key === 'd') {
    walkTo(state, Math.min(1210, state.pip.x + 120), null);
    event.preventDefault();
  } else if (event.key === 'Enter' || event.key === ' ') {
    // Interact with the nearest hotspot to Pip.
    let best = null;
    let bestD = Infinity;
    for (const hs of currentHotspots(state)) {
      const d = Math.abs((hs.x + hs.w / 2) - state.pip.x);
      if (d < bestD) { bestD = d; best = hs; }
    }
    if (best && bestD < 320) clickHotspot(best);
  } else if (event.key >= '1' && event.key <= '8') {
    const item = state.inventory[Number(event.key) - 1];
    if (item) clickInventory(item);
  }
}

function frame(ts) {
  const t = ts / 1000;
  const dt = Math.min(0.05, lastTs === 0 ? 0.016 : (ts - lastTs) / 1000);
  lastTs = ts;
  if (state.screen === 'play') {
    stepWalk(state, dt);
    tickDialogue(state, dt);
    // Once the closing lines are read, lift the ending screen.
    if (state.flags.won && state.dialogue.length === 0 && state.dialogueDone) {
      finishWin();
    }
  }
  render(ctx, state, t);
  requestAnimationFrame(frame);
}

canvas.addEventListener('pointerdown', onPointerDown);
canvas.addEventListener('pointermove', onPointerMove);
canvas.addEventListener('pointerleave', () => { state.mouse.inside = false; state.hover = null; });
window.addEventListener('keydown', onKeyDown);

// Deterministic screenshot scenes: ?shot=start|play|end&seed=1
const params = new URLSearchParams(window.location.search);
if (params.has('shot')) {
  const staged = stageShot(params.get('shot'), state, sounds);
  if (staged) {
    state.screen = staged.screen;
    started = true;
  }
}

announce();
requestAnimationFrame(frame);

// ---- Debug / play-test surface (read-only state plus real click helpers) ----
window.__game = {
  state,
  summary: () => summary(state),
  hotspots: () => currentHotspots(state).map((h) => ({ id: h.id, label: h.label, x: h.x, y: h.y, w: h.w, h: h.h, walkTo: h.walkTo })),
  inventory: () => [...state.inventory],
  has: (id) => hasItem(state, id),
  give: (id) => giveItem(state, id),
  clickAt: (x, y) => {
    const rect = canvas.getBoundingClientRect();
    const ev = new PointerEvent('pointerdown', {
      clientX: rect.left + (x / VIEW.w) * rect.width,
      clientY: rect.top + (y / VIEW.h) * rect.height,
      bubbles: true,
    });
    canvas.dispatchEvent(ev);
  },
  clickHotspot: (id) => {
    const hs = currentHotspots(state).find((h) => h.id === id);
    if (hs) clickHotspot(hs);
    return Boolean(hs);
  },
  selectItem: (id) => { if (hasItem(state, id)) { state.selected = id; return true; } return false; },
  start: () => { if (state.screen === 'title') beginGame(); },
};
