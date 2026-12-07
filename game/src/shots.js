// Screenshot staging for The Clockmaker's Last Letter.
// ?shot=start|play|end stages a real game state (never a mock-up) so the
// dossier screenshots show what the game genuinely looks like at each beat:
// the title over the workshop, mid-game in the garden with two inventory
// items and a dialogue line, and the midnight ending with the letter.

import { freshState, say } from './state.js';

/** Put `state` into the named scene and return the screen to show. */
export function stageShot(name, state, sounds) {
  const fresh = freshState();
  Object.keys(state).forEach((k) => { delete state[k]; });
  Object.assign(state, fresh);

  if (name === 'play') {
    // Mid-game: Pip is in the garden, rose picked, key and screwdriver found.
    state.screen = 'play';
    state.scene = 'garden';
    state.pip.x = 400;
    state.pip.facing = 1;
    state.flags.hasRose = true;
    state.flags.hasSmallKey = true;
    state.flags.hasScrewdriver = true;
    state.inventory = ['smallKey', 'screwdriver'];
    state.minutes = 22 * 60 + 35;
    say(state, 'Pip: "The rose hid a little brass key — and the toolbox gave me this screwdriver. The birdhouse looks loose…"');
    state.dialogueShown = state.dialogueFull;
    state.dialogueDone = true;
    return { screen: 'play' };
  }

  if (name === 'end') {
    // The ending: clock wound, twelve bells rung, the letter revealed.
    state.screen = 'end';
    state.scene = 'workshop';
    state.pip.x = 654;
    state.pip.facing = 1;
    state.flags.hasRose = true;
    state.flags.hasSmallKey = true;
    state.flags.drawerOpen = true;
    state.flags.hasOil = true;
    state.flags.hasScrewdriver = true;
    state.flags.birdhouseOpen = true;
    state.flags.hasGear = true;
    state.flags.deskOpen = true;
    state.flags.hasRustyKey = true;
    state.flags.hasWindingKey = true;
    state.flags.gearInstalled = true;
    state.flags.wound = true;
    state.flags.won = true;
    state.flags.bellsRung = true;
    state.inventory = ['letter'];
    state.minutes = 0;
    return { screen: 'end' };
  }

  // Anything else is the title: Pip waiting in the workshop at 9 PM.
  state.screen = 'title';
  state.scene = 'workshop';
  state.pip.x = 640;
  state.pip.facing = -1;
  state.minutes = 21 * 60;
  return { screen: 'title' };
}
