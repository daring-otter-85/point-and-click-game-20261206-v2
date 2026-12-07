// Game state for The Clockmaker's Last Letter.
// A plain object plus the verbs that change it: walk, pick up, use, combine,
// talk. Rendering and sound never mutate state directly; they read it.

import { ITEMS, LOOK_LINES, RECIPES, SCENES, WIN_LINES, objectiveFor, tockHint } from './data.js';

export const WALK_SPEED = 320; // logical pixels per second
export const ARRIVE_DIST = 8;

export function freshFlags() {
  return {
    hasRose: false,
    hasSmallKey: false,
    drawerOpen: false,
    hasOil: false,
    hasScrewdriver: false,
    birdhouseOpen: false,
    hasGear: false,
    deskOpen: false,
    hasRustyKey: false,
    hasWindingKey: false,
    gearInstalled: false,
    wound: false,
    won: false,
    bellsRung: false,
  };
}

export function freshState() {
  return {
    screen: 'title', // 'title' | 'play' | 'end'
    scene: 'workshop',
    pip: { x: 640, y: 560, facing: 1, walking: false, bob: 0 },
    walkTarget: null, // { x, then: () => void } | null
    pendingAction: null, // hotspot id to trigger on arrival
    inventory: [], // item ids, in pickup order
    selected: null, // selected inventory item id, or null
    flags: freshFlags(),
    minutes: 21 * 60, // 9:00 PM; each big step moves the night along
    dialogue: [], // queued lines
    dialogueShown: '',
    dialogueFull: '',
    dialogueTimer: 0,
    dialogueDone: true,
    hover: null, // hovered hotspot id, or 'inv:<id>' / 'btn:<id>'
    mouse: { x: 0, y: 0, inside: false },
    muted: false,
    message: '', // one-line status echo for screen readers / tests
    startedAt: 0,
    wonAt: 0,
  };
}

/** Clock face time as a string, e.g. "11:20 PM". */
export function clockText(state) {
  if (state.flags.wound) return '12:00 AM';
  const total = state.minutes;
  const h24 = Math.floor(total / 60) % 24;
  const m = total % 60;
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  const ampm = h24 >= 12 ? 'PM' : 'AM';
  return `${h12}:${String(m).padStart(2, '0')} ${ampm}`;
}

export function objective(state) {
  return objectiveFor(state.flags);
}

/** Advance the night by `mins` minutes, never past 11:59 PM before the win. */
export function advanceTime(state, mins) {
  state.minutes = Math.min(state.minutes + mins, 23 * 60 + 59);
}

/** Queue dialogue lines; the renderer types them out one at a time. */
export function say(state, lines) {
  const list = Array.isArray(lines) ? lines : [lines];
  for (const line of list) state.dialogue.push(line);
  if (state.dialogueDone) nextLine(state);
}

export function nextLine(state) {
  const line = state.dialogue.shift();
  if (line === undefined) {
    state.dialogueShown = '';
    state.dialogueFull = '';
    state.dialogueDone = true;
    return;
  }
  state.dialogueFull = line;
  state.dialogueShown = '';
  state.dialogueTimer = 0;
  state.dialogueDone = false;
}

/** Typewriter tick: reveal characters over time. */
export function tickDialogue(state, dt) {
  if (state.dialogueDone) return;
  state.dialogueTimer += dt;
  const chars = Math.floor(state.dialogueTimer / 0.022);
  state.dialogueShown = state.dialogueFull.slice(0, chars);
  if (chars >= state.dialogueFull.length) {
    state.dialogueShown = state.dialogueFull;
    state.dialogueDone = true;
  }
}

/** Tap while a line is typing finishes it; tap when done advances. */
export function pokeDialogue(state) {
  if (!state.dialogueDone) {
    state.dialogueShown = state.dialogueFull;
    state.dialogueDone = true;
    return true;
  }
  if (state.dialogue.length > 0) {
    nextLine(state);
    return true;
  }
  return false;
}

export function hasItem(state, id) {
  return state.inventory.includes(id);
}

export function giveItem(state, id) {
  if (!hasItem(state, id)) state.inventory.push(id);
}

export function takeItem(state, id) {
  const i = state.inventory.indexOf(id);
  if (i >= 0) state.inventory.splice(i, 1);
  if (state.selected === id) state.selected = null;
}

/** Walk Pip toward `x`, then run `then` once he arrives. */
export function walkTo(state, x, then) {
  state.walkTarget = { x: Math.max(70, Math.min(1210, x)), then: then ?? null };
  state.pip.walking = true;
}

export function stepWalk(state, dt) {
  if (!state.walkTarget) {
    state.pip.walking = false;
    return;
  }
  const target = state.walkTarget.x;
  const dx = target - state.pip.x;
  if (Math.abs(dx) <= ARRIVE_DIST) {
    state.pip.x = target;
    state.pip.walking = false;
    const then = state.walkTarget.then;
    state.walkTarget = null;
    if (then) then();
    return;
  }
  const step = Math.sign(dx) * WALK_SPEED * dt;
  state.pip.x += Math.abs(step) >= Math.abs(dx) ? dx : step;
  state.pip.facing = dx > 0 ? 1 : -1;
  state.pip.bob += dt * 11;
}

/** Try to combine two inventory items. Returns true when a recipe matched. */
export function tryCombine(state, a, b) {
  for (const recipe of RECIPES) {
    const match = (recipe.a === a && recipe.b === b) || (recipe.a === b && recipe.b === a);
    if (!match) continue;
    takeItem(state, recipe.a);
    takeItem(state, recipe.b);
    giveItem(state, recipe.result);
    if (recipe.result === 'windingKey') state.flags.hasWindingKey = true;
    advanceTime(state, 10);
    say(state, recipe.line);
    return true;
  }
  return false;
}

/**
 * The heart of the game: what happens when Pip reaches a hotspot.
 * Returns a sound key for main.js to play ('pickup' | 'use' | 'error' | 'meow' | null).
 */
export function activateHotspot(state, hotspot) {
  const f = state.flags;
  switch (hotspot.id) {
    case 'rose': {
      if (!f.hasRose) {
        f.hasRose = true;
        giveItem(state, 'rose');
        advanceTime(state, 10);
        say(state, 'Pip picks the red rose. Beneath it, half-buried in the soil — a small brass key!');
        return 'pickup';
      }
      if (!f.hasSmallKey) {
        f.hasSmallKey = true;
        giveItem(state, 'smallKey');
        advanceTime(state, 10);
        say(state, 'Pip digs where the rose grew and finds it: a small brass key, warm from the earth.');
        return 'pickup';
      }
      say(state, 'The rose bush sways gently. Nothing else hides here.');
      return null;
    }
    case 'drawer': {
      if (!f.drawerOpen) {
        if (!hasItem(state, 'smallKey')) {
          say(state, 'The drawer is locked tight. A small key would open it — if only Pip had one.');
          return 'error';
        }
        f.drawerOpen = true;
        f.hasOil = true;
        giveItem(state, 'oilCan');
        advanceTime(state, 10);
        say(state, 'Click! The little key turns. Inside the drawer: a can of golden clock oil.');
        return 'use';
      }
      say(state, 'The drawer stands open and empty now, smelling faintly of oil and old wood.');
      return null;
    }
    case 'toolbox': {
      if (!f.hasScrewdriver) {
        f.hasScrewdriver = true;
        giveItem(state, 'screwdriver');
        advanceTime(state, 10);
        say(state, 'Pip takes the flat-head screwdriver. It fits his hand like it was waiting for him.');
        return 'pickup';
      }
      say(state, 'The toolbox holds hammers, pliers and patience — nothing else Pip needs tonight.');
      return null;
    }
    case 'birdhouse': {
      if (!f.birdhouseOpen) {
        if (!hasItem(state, 'screwdriver')) {
          say(state, 'The birdhouse is screwed shut. Four tiny screws, and no way to turn them — yet.');
          return 'error';
        }
        f.birdhouseOpen = true;
        f.hasGear = true;
        giveItem(state, 'gear');
        advanceTime(state, 10);
        say(state, 'Pip unscrews the little roof — and there it is, hidden in the straw: a brass gear!');
        return 'use';
      }
      say(state, 'The birdhouse stands open. A sleepy bird blinks at Pip, unimpressed.');
      return null;
    }
    case 'desk': {
      if (!f.deskOpen) {
        if (!hasItem(state, 'smallKey')) {
          say(state, "The master's desk is locked. The same small key might fit — Pip saw one somewhere…");
          return 'error';
        }
        f.deskOpen = true;
        f.hasRustyKey = true;
        giveItem(state, 'rustyKey');
        advanceTime(state, 15);
        say(state, 'The desk drawer opens with a sigh of dust. Inside, wrapped in cloth: the winding key — rusted stiff.');
        return 'use';
      }
      say(state, 'The desk drawer is empty now, except for dust and the smell of old paper.');
      return null;
    }
    case 'trunk': {
      say(state, 'The trunk holds the master’s old coats and a hundred spare clock hands. No key — but Pip finds a note: "Oil frees what rust has frozen."');
      return null;
    }
    case 'clock': {
      if (f.wound) {
        say(state, 'The great clock ticks on, steady and true. Midnight has come and gone, and the town is safe.');
        return null;
      }
      if (!f.gearInstalled) {
        if (hasItem(state, 'gear')) {
          f.gearInstalled = true;
          takeItem(state, 'gear');
          advanceTime(state, 10);
          say(state, 'Pip fits the brass gear into the empty socket. It clicks home with a satisfying thunk. Now — the winding key!');
          return 'use';
        }
        say(state, 'The great clock is still, its face dark. A gear is missing from its works — Pip can see the empty socket.');
        return 'error';
      }
      if (!hasItem(state, 'windingKey')) {
        say(state, 'The gear is in, but the clock needs winding — and the winding key is still missing. Oil frees what rust has frozen.');
        return 'error';
      }
      return windClock(state);
    }
    case 'tock': {
      say(state, tockHint(f));
      return 'meow';
    }
    case 'fountain':
    case 'window': {
      say(state, LOOK_LINES[hotspot.id]);
      return null;
    }
    default:
      return null;
  }
}

/** The finale: wind the clock, ring twelve bells, reveal the letter. */
export function windClock(state) {
  const f = state.flags;
  f.wound = true;
  f.won = true;
  takeItem(state, 'windingKey');
  giveItem(state, 'letter');
  state.wonAt = Date.now();
  say(state, WIN_LINES);
  return 'win';
}

/** Use the selected inventory item on a hotspot (e.g. key on drawer). */
export function useSelectedOn(state, hotspot) {
  const sel = state.selected;
  if (!sel) return false;
  // The key-on-lock shortcuts: let the hotspot's own logic handle it.
  if ((hotspot.id === 'drawer' || hotspot.id === 'desk') && sel === 'smallKey') {
    state.selected = null;
    return 'delegate';
  }
  if (hotspot.id === 'clock' && sel === 'windingKey' && state.flags.gearInstalled) {
    state.selected = null;
    return 'delegate';
  }
  if (hotspot.id === 'clock' && sel === 'gear' && !state.flags.gearInstalled) {
    state.selected = null;
    return 'delegate';
  }
  if (hotspot.id === 'birdhouse' && sel === 'screwdriver' && !state.flags.birdhouseOpen) {
    state.selected = null;
    return 'delegate';
  }
  state.message = `The ${ITEMS[sel].name.toLowerCase()} doesn't help there.`;
  say(state, `Pip tries the ${ITEMS[sel].name.toLowerCase()} on the ${hotspot.label.toLowerCase()} — no good.`);
  state.selected = null;
  return 'error';
}

/** The hotspots of the current scene, for rendering and hit-testing. */
export function currentHotspots(state) {
  return SCENES[state.scene].hotspots;
}

/** A one-line summary for tests and the status line. */
export function summary(state) {
  return [
    `screen=${state.screen}`,
    `scene=${state.scene}`,
    `inv=${state.inventory.join(',') || 'empty'}`,
    `time=${clockText(state)}`,
    `won=${state.flags.won}`,
  ].join(' ');
}
