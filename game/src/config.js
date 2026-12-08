// Comet Cup Soccer — tuning and team definitions. One job: constants.
export const VIEW = { w: 960, h: 600 };

// Pitch sits between two crowd stands; goals stick out left and right.
export const PITCH = { x: 70, y: 78, w: 820, h: 444 };
export const GOAL = { halfWidth: 58, depth: 20, postR: 4 };
export const CENTRE = { x: PITCH.x + PITCH.w / 2, y: PITCH.y + PITCH.h / 2 };

export const MATCH_SECONDS = 120; // 2:00 match
export const WIN_GOALS = 3; // first to 3 ends the match early
export const PLAYER_R = 13;
export const BALL_R = 7;

export const SPEEDS = { walk: 172, sprint: 248, ai: 160, gk: 205, dive: 265 };
export const STAMINA = { max: 100, sprintDrain: 30, regen: 18, minSprint: 12 };
export const BALL = { friction: 250, passSpeed: 410, shotSpeed: 640, shotLift: 250, claimSpeed: 260 };
export const TACKLE = { range: 20, cooldown: 1.4, stealChance: 0.3 };

export const TEAMS = [
  { name: 'COMETS', short: 'COM', color: '#2563eb', dark: '#1e40af', trim: '#ffffff', attack: 1 },
  { name: 'FOXES', short: 'FOX', color: '#dc2626', dark: '#991b1b', trim: '#ffffff', attack: -1 },
];

// Formation spots, x measured from the team's own goal line, for 5 players:
// goalkeeper, two defenders, one midfielder, one forward.
export const FORMATION = [
  { role: 'GK', x: 46, y: 300 },
  { role: 'DF', x: 235, y: 185 },
  { role: 'DF', x: 235, y: 415 },
  { role: 'MF', x: 430, y: 300 },
  { role: 'FW', x: 625, y: 300 },
];

export const CONTROLS =
  'Move: WASD / Arrows  ·  Pass: J / Space / Click  ·  Shoot: K / X  ·  Sprint: Shift / L  ·  Pause: P  ·  Restart: R';
