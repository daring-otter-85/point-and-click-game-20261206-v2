// Data for The Clockmaker's Last Letter: scenes, hotspots, items, dialogue.
// Pure data and small text helpers. All puzzle rules live in state.js; all
// drawing lives in render.js. Nothing here touches the DOM or the canvas.

export const VIEW = { w: 1280, h: 720 };
export const FLOOR_Y = 596;
export const TOPBAR_H = 46;
export const DIALOGUE_Y = 604;
export const INVENTORY_Y = 660;

/** The three rooms Pip can walk between. */
export const SCENES = {
  workshop: {
    id: 'workshop',
    name: 'The Workshop',
    floorY: FLOOR_Y,
    blurb: 'Warm lamplight, sawdust, and the smell of brass polish.',
    hotspots: [
      { id: 'clock', label: 'The Great Clock', x: 548, y: 92, w: 212, h: 268, walkTo: 654, kind: 'use' },
      { id: 'drawer', label: 'The Locked Drawer', x: 168, y: 372, w: 158, h: 118, walkTo: 247, kind: 'use' },
      { id: 'toolbox', label: 'Toolbox', x: 372, y: 462, w: 132, h: 72, walkTo: 438, kind: 'use' },
      { id: 'tock', label: 'Tock the Brass Cat', x: 872, y: 512, w: 148, h: 84, walkTo: 946, kind: 'talk' },
      { id: 'doorGarden', label: 'Door to the Garden', x: 26, y: 296, w: 84, h: 208, walkTo: 74, kind: 'exit', to: 'garden' },
      { id: 'stairsAttic', label: 'Stairs to the Attic', x: 1152, y: 296, w: 102, h: 220, walkTo: 1202, kind: 'exit', to: 'attic' },
    ],
  },
  garden: {
    id: 'garden',
    name: 'The Moonlit Garden',
    floorY: FLOOR_Y,
    blurb: 'Cool night air, wet grass, and one rose that refuses to sleep.',
    hotspots: [
      { id: 'rose', label: 'The Red Rose', x: 296, y: 372, w: 148, h: 118, walkTo: 370, kind: 'use' },
      { id: 'birdhouse', label: 'The Birdhouse', x: 748, y: 168, w: 132, h: 138, walkTo: 814, kind: 'use' },
      { id: 'fountain', label: 'The Old Fountain', x: 972, y: 372, w: 188, h: 124, walkTo: 1066, kind: 'look' },
      { id: 'doorWorkshop', label: 'Back to the Workshop', x: 26, y: 296, w: 84, h: 208, walkTo: 74, kind: 'exit', to: 'workshop' },
    ],
  },
  attic: {
    id: 'attic',
    name: 'The Dusty Attic',
    floorY: FLOOR_Y,
    blurb: 'Moonlight through the round window; every beam hums a low note.',
    hotspots: [
      { id: 'desk', label: "The Master's Desk", x: 412, y: 352, w: 228, h: 148, walkTo: 526, kind: 'use' },
      { id: 'trunk', label: 'The Old Trunk', x: 852, y: 452, w: 156, h: 96, walkTo: 930, kind: 'use' },
      { id: 'window', label: 'The Round Window', x: 142, y: 132, w: 168, h: 186, walkTo: 226, kind: 'look' },
      { id: 'stairsDown', label: 'Stairs Down', x: 1152, y: 296, w: 102, h: 220, walkTo: 1202, kind: 'exit', to: 'workshop' },
    ],
  },
};

/** Everything Pip can carry. `icon` picks the little drawing in render.js. */
export const ITEMS = {
  rose: { id: 'rose', name: 'Red Rose', icon: 'rose', hint: 'A rose, still warm from the day. Its thorns are sharp.' },
  smallKey: { id: 'smallKey', name: 'Small Brass Key', icon: 'key', hint: 'A small brass key, hidden under the rose. It fits small locks.' },
  oilCan: { id: 'oilCan', name: 'Oil Can', icon: 'oil', hint: 'Clock oil, thin and golden. Good for anything rusted stiff.' },
  screwdriver: { id: 'screwdriver', name: 'Screwdriver', icon: 'driver', hint: 'A flat-head screwdriver, worn smooth by years of use.' },
  gear: { id: 'gear', name: 'Brass Gear', icon: 'gear', hint: 'A brass gear, bright as a new coin. The clock is missing one just like it.' },
  rustyKey: { id: 'rustyKey', name: 'Rusty Winding Key', icon: 'rusty', hint: 'The winding key — but rust has frozen it solid. It needs oil.' },
  windingKey: { id: 'windingKey', name: 'Winding Key', icon: 'windkey', hint: 'The winding key, oiled and gleaming. It turns like new.' },
  letter: { id: 'letter', name: "The Clockmaker's Letter", icon: 'letter', hint: 'A letter in the master’s hand. It was waiting for midnight.' },
};

/** Which two inventory items combine, and what they become. */
export const RECIPES = [
  { a: 'oilCan', b: 'rustyKey', result: 'windingKey', line: 'Pip drips golden oil onto the rusted key and works it gently… it turns! The winding key is free.' },
];

/** The objective line at the top, by how far Pip has got. */
export function objectiveFor(flags) {
  if (flags.wound) return 'Midnight has come. Read the letter.';
  if (flags.gearInstalled) return 'The gear is in. Wind the great clock with the winding key!';
  if (flags.hasWindingKey) return 'You have the winding key. Fit the missing gear, then wind the clock.';
  if (flags.hasRustyKey) return 'The winding key is rusted stiff. Oil would free it.';
  if (flags.hasGear) return 'You have the brass gear. Find the winding key — try the attic desk.';
  if (flags.hasScrewdriver) return 'The birdhouse in the garden looks loose. Something is hidden inside.';
  if (flags.drawerOpen) return 'Oil can in hand. Now find the winding key — and the missing gear.';
  if (flags.hasSmallKey) return 'A small brass key! Something in the workshop is locked…';
  if (flags.hasRose) return 'A rose! Something glints in the soil where it grew. Dig a little deeper.';
  return 'Wind the great clock before midnight. Start by looking around the garden — roses remember things.';
}

/** Tock the brass cat's hint, by how far Pip has got. */
export function tockHint(flags) {
  if (flags.wound) return 'Tock purrs, a low brass hum. "Twelve bells, little Pip. Twelve. Go on — read it."';
  if (flags.gearInstalled) return 'Tock flicks an ear toward the clock. "One key, one turn, one midnight. You know what to do."';
  if (flags.hasWindingKey) return 'Tock stretches. "The clock is missing a tooth, Pip. A gear-shaped tooth. Then wind."';
  if (flags.hasRustyKey) return 'Tock sniffs the rusty key and sneezes a puff of dust. "Oil, Pip. Everything old wants oil."';
  if (flags.hasGear) return 'Tock bats at the brass gear. "Pretty. The desk upstairs keeps secrets, little key-holder."';
  if (flags.hasScrewdriver) return 'Tock eyes the birdhouse through the door. "Birds hide shiny things. Unscrew it, Pip."';
  if (flags.drawerOpen) return 'Tock curls around the oil can. "Oil for rust, screwdriver for screws. The clock wants both."';
  if (flags.hasSmallKey) return 'Tock blinks slowly. "Small keys open small locks. The drawer by the bench, Pip."';
  if (flags.hasRose) return 'Tock nudges the rose with his nose. "Pretty, yes. But look where it grew, not at it."';
  return 'Tock yawns, showing brass teeth. "Midnight, little Pip. The garden first — roses remember things."';
}

/** What Pip says when he looks at scenery that is only scenery. */
export const LOOK_LINES = {
  fountain: 'The fountain is dry, but the stone fish still looks thirsty. Moonlight pools in the basin like spilled milk.',
  window: 'Through the round window the whole sleeping town glitters. Somewhere below, a dog dreams out loud.',
};

/** The letter Pip finds when the clock strikes twelve. */
export const LETTER_TEXT = [
  'My dear Pip,',
  'If you are reading this, you wound the clock — so you are ready.',
  'A clock is not gears and springs. It is a promise: that tomorrow',
  'will come, on time, for everyone who is waiting for it.',
  'Keep it wound, keep it true, and the town will never lose a minute.',
  '— Your master, the Clockmaker',
];

export const INTRO_LINES = [
  'Pip: "Midnight is coming, and the great clock has stopped!"',
  'Tock: "Then wind it, little Pip. Before the twelfth bell."',
  'Pip: "The winding key is missing, the gear is gone… where do I even start?"',
  'Tock: "The garden first. Roses remember things."',
];

export const WIN_LINES = [
  'The great clock shudders — and begins to turn.',
  'One… two… three… TWELVE bells ring out across the sleeping town.',
  'And as the last bell fades, a drawer in the clock sighs open.',
  'Inside: a letter, in the master’s hand, addressed to Pip.',
];
