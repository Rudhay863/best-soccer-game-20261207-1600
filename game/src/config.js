// config.js — every number that tunes Riverside Derby lives here, so a
// balance change never means hunting through the game loop.
export const PITCH = {
  width: 1280,
  height: 720,
  left: 70,
  right: 1210,
  top: 90,
  bottom: 630,
  goalHalfHeight: 78,
  goalDepth: 34,
};

export const MATCH = {
  // A short, sharp match: 90 seconds of play, shown as a 01:30 clock.
  durationSeconds: 90,
  goalCelebrationSeconds: 3.2,
  kickoffPauseSeconds: 0.9,
};

export const PLAYER = {
  radius: 15,
  walkSpeed: 235,
  sprintSpeed: 335,
  accel: 2600,
  staminaMax: 100,
  sprintDrainPerSecond: 34,
  staminaRegenPerSecond: 20,
  tackleRange: 24,
  tackleCooldownSeconds: 0.9,
  controlRingRadius: 22,
};

export const BALL = {
  radius: 9,
  frictionPerSecond: 1.15,
  dribbleDistance: 24,
  passSpeed: 560,
  shootSpeed: 820,
  maxSpeed: 950,
  trapDistance: 30,
  // A shot rises: its visual height peaks mid-flight and falls again.
  shotRiseSpeed: 150,
  gravityPerSecond: 320,
};

export const TEAMS = {
  blue: {
    name: 'Riverside Blues',
    short: 'BLU',
    kit: '#2563eb',
    kitTrim: '#ffffff',
    socks: '#1e40af',
    attacksRight: true,
  },
  red: {
    name: 'Harbour Reds',
    short: 'RED',
    kit: '#dc2626',
    kitTrim: '#ffffff',
    socks: '#7f1d1d',
    attacksRight: false,
  },
};

// Home spots on the pitch (fractions of the pitch), GK first, then two
// defenders, then two forwards. Mirrored for the team attacking left.
export const FORMATION = [
  { x: 0.06, y: 0.5, role: 'keeper' },
  { x: 0.28, y: 0.24, role: 'defender' },
  { x: 0.28, y: 0.76, role: 'defender' },
  { x: 0.55, y: 0.32, role: 'forward' },
  { x: 0.55, y: 0.68, role: 'forward' },
];

export const CROWD = {
  rows: 2,
  seatGap: 26,
  // Palette of shirt colours for the crowd dots around the pitch.
  shirts: ['#f59e0b', '#10b981', '#f472b6', '#a78bfa', '#f8fafc', '#38bdf8', '#fb7185', '#facc15'],
};
