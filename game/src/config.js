// Golden Hour Derby — constants: pitch, colours, speeds, match length.
// One job: every magic number for the game lives here, so tuning never
// touches the simulation, the renderer, or the input code.

export const VIEW = { W: 1280, H: 720 };

// The pitch sits inside a ring of crowd. Goals open left and right.
export const PITCH = { x: 96, y: 120, w: 1088, h: 500 };
export const GOAL = { depth: 30, half: 72 }; // mouth half-height, in px

export const MATCH = {
  realSeconds: 120, // a full match lasts 2 real minutes …
  showMinutes: 90,  // … shown on the clock as 0' → 90'
  goalBannerSeconds: 2.2,
};

export const PLAYER = {
  radius: 14,
  walkSpeed: 215,
  sprintSpeed: 305,
  tiredSpeed: 165,
  accel: 2600,
  dribbleOffset: 20,
  stealRadius: 17,
  stealSeconds: 0.32,
  tackleCooldown: 0.6,
};

export const BALL = {
  radius: 8,
  friction: 0.55,      // per-second velocity damping while rolling
  bounce: 0.62,        // wall bounce keeps play flowing (no throw-ins)
  passSpeed: 520,
  shootSpeed: 680,
  tiredShoot: 500,
  captureRadius: 18,   // a loose ball this close is controlled
  maxSpeed: 900,
};

export const STAMINA = {
  max: 100,
  sprintDrain: 22,     // per second while sprinting
  regen: 9,             // per second otherwise
  tiredBelow: 25,       // below this: slower, weaker shots
};

export const TEAMS = {
  home: {
    key: 'home',
    name: 'Ember FC',
    short: 'EMB',
    kit: '#ff6b1a',
    kitDark: '#c24a05',
    trim: '#ffd23e',
    attackDir: 1,       // attacks the right-hand goal
  },
  away: {
    key: 'away',
    name: 'Tide FC',
    short: 'TID',
    kit: '#1f8fff',
    kitDark: '#0d55a8',
    trim: '#bfe9ff',
    attackDir: -1,      // attacks the left-hand goal
  },
};

// Formation slots as fractions of the pitch, from the team's own goal.
// [x, y] with x measured from the defending goal line, y across the pitch.
export const FORMATION = {
  gk: [0.04, 0.5],
  dfL: [0.24, 0.28],
  dfR: [0.24, 0.72],
  mfL: [0.48, 0.24],
  mfR: [0.48, 0.76],
  fw: [0.66, 0.5],
};
export const ROLES = ['gk', 'dfL', 'dfR', 'mfL', 'mfR', 'fw'];

export const COLOURS = {
  grassA: '#4da34a',
  grassB: '#458f43',
  line: 'rgba(255,255,255,0.92)',
  crowdBg: '#2e5d33',
  standA: '#e8e4d8',
  standB: '#d8d2c0',
  hudBg: 'rgba(12,20,14,0.82)',
  hudText: '#ffffff',
  ball: '#f5f2e8',
  ballShadow: 'rgba(0,0,0,0.35)',
  skyTop: '#ff9a3d',
  skyBottom: '#ff5e62',
  sun: '#ffd76a',
};
