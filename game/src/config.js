// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical area;
// the renderer scales it to the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720, groundY: 664 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const PLAYER = {
  width: 72,
  height: 24,
  speed: 560,
  invulnerable: 2.5,
};

export const LIVES = 3;

export const KNIFE = {
  minWidth: 40,
  maxWidth: 110,
  height: 36,
  speed: 240,
  speedPerLevel: 30,
  speedJitter: 90,
  interval: 0.55,
  intervalScale: 0.88,
  minInterval: 0.14,
  dodgePoints: 1,
};

/** A wide, slow oven that drops from the sky: a hazard the turkey must run out from under. */
export const OVEN = {
  width: 150,
  height: 110,
  speed: 170,
  speedPerLevel: 14,
  targets: 4,
  interval: 4.2,
  intervalScale: 0.92,
  minInterval: 2.2,
  first: 7,
};

export const CORN = {
  size: 24,
  speed: 190,
  speedPerLevel: 14,
  interval: 1.4,
  intervalJitter: 0.8,
  points: 10,
  comboTime: 2.6,
  comboMax: 5,
};

/** The farmer closes in when the turkey loiters, and falls behind when it sprints right. */
export const FARMER = {
  width: 78,
  height: 96,
  startGap: 420,
  closeSpeed: 34,
  closePerLevel: 6,
  sprintRelief: 120,
};

/** Run to the barn: the escape meter fills with distance, faster while sprinting. */
export const ESCAPE = {
  goal: 420,
  baseRate: 7,
  sprintRate: 12,
};

/** Seconds of play per level, and the last level: speeds and spawn rates stop growing there. */
export const LEVEL = { seconds: 12, max: 12 };

/** How many falling things can exist at once; the pool is allocated once, at boot. */
export const POOL_SIZE = 72;

/** A warm Thanksgiving palette: farmyard dusk, harvest gold, pumpkin orange, crisp leaves. */
export const PALETTE = {
  backdrop: '#1a110d',
  sky: '#3b2418',
  skyTop: '#5b3220',
  ground: '#5c3a1e',
  groundStripe: '#744824',
  barn: '#a83b2b',
  barnRoof: '#d9663f',
  player: '#a9602d',
  playerLight: '#c47a3c',
  tail: ['#8f3f1f', '#cf6b25', '#f0a83c', '#a8552a', '#e0902f'],
  head: '#e4c79a',
  beak: '#f2a630',
  wattle: '#d94b3a',
  farmer: '#40516b',
  farmerHat: '#7b4a24',
  farmerSkin: '#e0ac7e',
  knife: '#d9e1e9',
  handle: '#6d3f20',
  oven: '#9aa3ae',
  ovenDoor: '#2c323b',
  ovenGlow: '#f08b35',
  shadow: '#0d0806',
  corn: '#f7cf55',
  cornLeaf: '#7fa03a',
  smoke: '#cbbfae',
  panel: '#241a16',
  text: '#fff3dc',
  muted: '#c9a98a',
  accent: '#f0a83c',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'turkey-run-escape.best';
