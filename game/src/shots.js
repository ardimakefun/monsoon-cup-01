// Deterministic shot presets (?shot=cover|kickoff|play|end&seed=1) using real wind physics trails.

import { PITCH_HALF_X, PITCH_HALF_Z } from './constants.js';
import { stepBallPhysics } from './physics.js';
import { buildWindState } from './wind.js';

function placeRoster(players, coords) {
  for (let i = 0; i < players.length && i < coords.length; i++) {
    const [x, z, yaw, stamina, extra = {}] = coords[i];
    const p = players[i];
    p.x = x;
    p.z = z;
    p.yaw = yaw;
    p.stamina = stamina;
    p.vx = extra.vx ?? 0;
    p.vz = extra.vz ?? 0;
    p.stridePhase = extra.stride ?? 0;
    p.kickTimer = extra.kickTimer ?? 0;
    p.diveTimer = extra.diveTimer ?? 0;
    p.diveDir = extra.diveDir ?? 1;
    p.pressRing = Boolean(extra.pressRing);
  }
}

// Simulates real wind physics from a launch state so the trail bends naturally under computeWindAcceleration.
function integrateRealWindTrajectory(ball, windState, startX, startY, startZ, vx, vy, vz, steps, dt, againstWind) {
  ball.x = startX;
  ball.y = startY;
  ball.z = startZ;
  ball.vx = vx;
  ball.vy = vy;
  ball.vz = vz;
  ball.againstWindKick = againstWind;
  ball.kickKind = againstWind ? 'shoot' : 'loft';
  ball.trail = [{ x: startX, y: startY, z: startZ, speed: Math.hypot(vx, vy, vz), againstWind, kind: ball.kickKind }];
  ball.trailTick = 0;

  for (let i = 0; i < steps; i++) {
    stepBallPhysics(ball, windState, dt);
  }
}

export function applyShotPreset(shotName, sim) {
  const key = (shotName || '').toLowerCase();

  if (key === 'goal') {
    sim.phase = 'goal';
    sim.half = 2;
    sim.matchTime = 82 * 60 + 7;
    sim.score = { home: 4, away: 2 };
    sim.windState = buildWindState(-1, 3.0, 9.5);
    sim.eventBanner = { text: 'GOAL! +2 AGAINST THE WIND!', tone: 'double', timer: 3.0 };
    sim.crowdExcitement = 1.0;
    sim.goalNetRipple = { home: 0, away: 1.0 };
    sim.activeHomeIndex = 6; // #9 D. Kael

    placeRoster(sim.homePlayers, [
      [-33.8, 0.0, Math.PI * 0.5, 92],
      [-15.0, -8.5, 1.4, 72],
      [-13.5, 8.2, 1.35, 70],
      [2.0, -9.5, 1.3, 64, { vx: 4.0, stride: 1.1 }],
      [8.5, 9.8, 1.15, 58, { vx: 4.5, stride: 2.3 }],
      [24.5, -5.2, 1.45, 52, { vx: 5.2, stride: 1.7 }],
      [14.5, 4.2, 1.65, 36, { vx: 4.5, stride: 2.4 }],
    ]);
    placeRoster(sim.awayPlayers, [
      [34.3, -1.6, -Math.PI * 0.5, 86, { diveTimer: 0.4, diveDir: -1 }],
      [25.5, -4.0, -1.7, 65],
      [24.2, 4.5, -1.9, 63],
      [17.5, 1.4, -1.5, 61],
      [12.0, -8.2, -1.8, 68],
      [-2.0, 3.0, -1.6, 61],
      [-6.5, -6.2, -1.7, 65],
    ]);

    // Real against-the-wind curling strike just past the right goal line into the rippling net
    integrateRealWindTrajectory(
      sim.ball,
      sim.windState,
      8.5,
      0.85,
      5.5,
      37.5,
      11.4,
      -23.5,
      57,
      1 / 60,
      true,
    );

    return {
      camPos: { x: 14, y: 20, z: 36 },
      camLook: { x: 25, y: 1.8, z: -0.5 },
      weatherWarmupSteps: 65,
      pressActive: false,
    };
  }

  if (key === 'play') {
    sim.phase = 'playing';
    sim.half = 1;
    sim.matchTime = 37 * 60 + 51;
    sim.score = { home: 1, away: 2 };
    sim.windState = buildWindState(1, 3.0, 0.88);
    sim.eventBanner = { text: 'WIND GUST!', tone: 'gust', timer: 2.5 };
    sim.crowdExcitement = 0.45;
    sim.activeHomeIndex = 4; // #7 K. Aris

    placeRoster(sim.homePlayers, [
      [-33.5, 0.2, Math.PI * 0.5, 96],
      [-21.0, -9.5, 1.3, 82, { vx: 2.0 }],
      [-19.5, 8.8, 1.4, 79, { vx: 2.2 }],
      [-6.5, -11.5, 1.2, 74, { vx: 4.5, stride: 1.4 }],
      [-3.5, 14.2, 0.65, 64, { vx: 3.8, kickTimer: 0.22 }],
      [13.5, -4.5, 1.25, 68, { vx: 5.2, stride: 2.1 }],
      [15.2, 6.4, 1.1, 61, { vx: 5.8, stride: 0.9 }],
    ]);
    placeRoster(sim.awayPlayers, [
      [33.8, 0.4, -Math.PI * 0.5, 95],
      [21.5, -7.2, -1.6, 78],
      [18.2, 7.6, -1.4, 74, { pressRing: true }],
      [8.0, -9.0, -1.8, 71],
      [5.5, 10.5, -1.5, 76],
      [-7.5, -4.5, -1.9, 69],
      [-9.0, 6.2, -1.7, 65],
    ]);

    // Real lofted cross from (-3.5, 14.2) curling strongly rightward (+X) under Level 3 wind gust!
    integrateRealWindTrajectory(
      sim.ball,
      sim.windState,
      -3.5,
      0.7,
      14.2,
      4.5,
      11.6,
      -17.5,
      58,
      1 / 60,
      false,
    );

    return {
      camPos: { x: 0, y: 28.5, z: 56.5 },
      camLook: { x: 0, y: 1.2, z: -1.0 },
      weatherWarmupSteps: 55,
      pressActive: false,
    };
  }

  if (key === 'cover') {
    sim.phase = 'playing';
    sim.half = 2;
    sim.matchTime = 81 * 60 + 11;
    sim.score = { home: 2, away: 2 };
    // 2nd half wind blows LEFT (-1) at strength 3.0 with strong cross swirl; MONSOON attacks RIGHT (+1) -> AGAINST THE WIND 2x!
    sim.windState = buildWindState(-1, 3.0, 9.5);
    sim.eventBanner = { text: 'AGAINST THE WIND 2x!', tone: 'double', timer: 3.0 };
    sim.crowdExcitement = 0.85;
    sim.activeHomeIndex = 6; // #9 D. Kael

    placeRoster(sim.homePlayers, [
      [-33.8, 0.0, Math.PI * 0.5, 92],
      [-18.0, -9.2, 1.4, 72],
      [-16.5, 9.0, 1.35, 70],
      [-2.0, -10.5, 1.3, 64, { vx: 4.0, stride: 1.1 }],
      [4.5, 10.8, 1.15, 58, { vx: 4.5, stride: 2.3 }],
      [18.5, -6.5, 1.35, 54, { vx: 5.5, stride: 1.7 }],
      [8.5, 5.5, 1.88, 38, { vx: 4.2, kickTimer: 0.24 }],
    ]);
    placeRoster(sim.awayPlayers, [
      [34.2, -0.6, -Math.PI * 0.5, 88, { diveTimer: 0.4, diveDir: -1 }],
      [22.5, -4.5, -1.7, 66],
      [20.2, 5.2, -1.9, 64],
      [13.8, 1.8, -1.5, 62],
      [9.2, -8.8, -1.8, 69],
      [-4.0, 3.2, -1.6, 61],
      [-8.5, -6.5, -1.7, 65],
    ]);

    // Real banana-curved shot by #9 D. Kael stopping STILL IN MIDAIR (y = 2.12) fighting the -X headwind!
    integrateRealWindTrajectory(
      sim.ball,
      sim.windState,
      8.5,
      0.85,
      5.5,
      37.5,
      11.4,
      -23.5,
      52,
      1 / 60,
      true,
    );

    return {
      camPos: { x: 0, y: 26.5, z: 55.0 },
      camLook: { x: 0, y: 1.4, z: -0.5 },
      weatherWarmupSteps: 65,
      pressActive: false,
    };
  }

  // 'end' (4-fulltime.jpg): fresh Monsoon Cup statistics consistent with 4-3 score
  sim.phase = 'fulltime';
  sim.half = 2;
  sim.matchTime = 90 * 60;
  sim.score = { home: 4, away: 3 };
  sim.windState = buildWindState(-1, 2.2, -0.45);
  sim.eventBanner = { text: '', tone: 'info', timer: 0 };
  sim.crowdExcitement = 0.92;
  sim.activeHomeIndex = 6;

  sim.stats = {
    home: {
      goalsTotal: 3,
      goalsWithWind: 2,
      goalsAgainstWind: 1,
      points: 4,
      shots: 16,
      shotsOnTarget: 10,
      passesAttempted: 72,
      passesCompleted: 44,
      possessionTime: 53,
      windBentCrosses: 9,
      tacklesWon: 19,
    },
    away: {
      goalsTotal: 2,
      goalsWithWind: 1,
      goalsAgainstWind: 1,
      points: 3,
      shots: 13,
      shotsOnTarget: 7,
      passesAttempted: 68,
      passesCompleted: 39,
      possessionTime: 47,
      windBentCrosses: 6,
      tacklesWon: 15,
    },
    goalLog: [
      { minute: 14, team: 'home', scorer: 'K. Aris', points: 1, mode: 'with' },
      { minute: 29, team: 'away', scorer: 'R. Solan', points: 2, mode: 'against' },
      { minute: 44, team: 'home', scorer: 'T. Veda', points: 1, mode: 'with' },
      { minute: 82, team: 'home', scorer: 'D. Kael', points: 2, mode: 'against' },
      { minute: 87, team: 'away', scorer: 'M. Orin', points: 1, mode: 'with' },
    ],
  };

  placeRoster(sim.homePlayers, [
    [-33.5, 0.2, Math.PI * 0.5, 72],
    [-19, -8, 1.2, 41],
    [-16, 7, 1.4, 38],
    [-4, -6, 1.1, 28],
    [2, 9, 1.3, 24],
    [16, -4, 1.5, 19],
    [19.5, 3.8, 1.2, 3], // #9 D. Kael TIRED 3%
  ]);
  placeRoster(sim.awayPlayers, [
    [33.5, -0.4, -Math.PI * 0.5, 76],
    [22, -6, -1.5, 34],
    [21, 5, -1.7, 31],
    [8, -8, -1.4, 29],
    [6, 7, -1.6, 26],
    [-10, -3, -1.5, 22],
    [-12, 4, -1.8, 18],
  ]);

  sim.ball.x = 24;
  sim.ball.y = 0.38;
  sim.ball.z = 2.5;
  sim.ball.trail = [];

  return {
    camPos: { x: 0, y: 33, z: 47.5 },
    camLook: { x: 0, y: 0, z: -2.0 },
    weatherWarmupSteps: 50,
    pressActive: false,
  };
}
