// Pitch geometry, physics constants, wind aerodynamics, and 7v7 team definitions.

export const PITCH_HALF_X = 36;
export const PITCH_HALF_Z = 23;
export const GOAL_HALF_W = 4.6;
export const GOAL_HEIGHT = 4.0;
export const GOAL_DEPTH = 2.6;
export const PENALTY_DEPTH = 12.5;
export const PENALTY_HALF_W = 11.0;
export const GOAL_BOX_DEPTH = 4.8;
export const GOAL_BOX_HALF_W = 6.2;
export const CENTER_RADIUS = 7.2;

export const BALL_RADIUS = 0.38;
export const GRAVITY = 22.5;
export const GROUND_DRAG = 0.988;
export const AIR_DRAG = 0.996;
export const WET_BOUNCE_SKIP = 1.04;
export const BALL_BOUNCE_Y = 0.56;

// Real aerodynamic wind parameters applied by stepBallPhysics.
export const WIND_ACCEL_X = 4.2;
export const WIND_CROSS_Z = 1.4;
export const WIND_HEIGHT_FULL = 4.5;
export const WIND_GROUND_FACTOR = 0.04;

export const MATCH_SECONDS_TOTAL = 5400;
export const HALF_SECONDS = 2700;
export const MATCH_REAL_SECONDS = 180;
export const CLOCK_SCALE = MATCH_SECONDS_TOTAL / MATCH_REAL_SECONDS;

export const PLAYER_BASE_SPEED = 10.6;
export const PLAYER_SPRINT_MULT = 1.38;
export const PLAYER_TIRED_MULT = 0.72;
export const PLAYER_CONTROL_RADIUS = 1.45;
export const STAMINA_DRAIN_PER_SEC = 26;
export const STAMINA_REGEN_PER_SEC = 14;
export const TIRED_THRESHOLD = 15;

export const TEAMS = {
  home: {
    id: 'home',
    shortName: 'MONSOON',
    fullName: 'MONSOON UNITED',
    primary: '#00cbb8',
    trim: '#a8fff5',
    shorts: '#092232',
    keeper: '#9d4edd',
    attackDir: 1,
    roster: [
      { number: 1, name: 'S. Nava', role: 'GK', baseX: -0.92, baseZ: 0.0 },
      { number: 2, name: 'L. Oka', role: 'DEF', baseX: -0.58, baseZ: -0.44 },
      { number: 4, name: 'R. Tane', role: 'DEF', baseX: -0.56, baseZ: 0.44 },
      { number: 6, name: 'B. Cero', role: 'MID', baseX: -0.24, baseZ: -0.52 },
      { number: 7, name: 'K. Aris', role: 'MID', baseX: -0.18, baseZ: 0.48 },
      { number: 10, name: 'T. Veda', role: 'FWD', baseX: -0.08, baseZ: -0.22 },
      { number: 9, name: 'D. Kael', role: 'FWD', baseX: -0.04, baseZ: 0.24 },
    ],
  },
  away: {
    id: 'away',
    shortName: 'TYPHOON',
    fullName: 'TYPHOON FC',
    primary: '#ff9f1c',
    trim: '#fff0c4',
    shorts: '#1c1926',
    keeper: '#db2777',
    attackDir: -1,
    roster: [
      { number: 1, name: 'V. Roko', role: 'GK', baseX: 0.92, baseZ: 0.0 },
      { number: 3, name: 'H. Sato', role: 'DEF', baseX: 0.58, baseZ: -0.44 },
      { number: 5, name: 'E. Dral', role: 'DEF', baseX: 0.56, baseZ: 0.44 },
      { number: 8, name: 'J. Kova', role: 'MID', baseX: 0.24, baseZ: -0.52 },
      { number: 11, name: 'M. Orin', role: 'MID', baseX: 0.18, baseZ: 0.48 },
      { number: 10, name: 'P. Zale', role: 'FWD', baseX: 0.08, baseZ: -0.22 },
      { number: 9, name: 'R. Solan', role: 'FWD', baseX: 0.04, baseZ: 0.24 },
    ],
  },
};
