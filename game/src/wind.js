// Deterministic storm wind schedule, aerodynamic ball acceleration, and +1/+2 goal scoring rules.

import {
  BALL_RADIUS,
  HALF_SECONDS,
  MATCH_SECONDS_TOTAL,
  WIND_ACCEL_X,
  WIND_CROSS_Z,
  WIND_GROUND_FACTOR,
  WIND_HEIGHT_FULL,
} from './constants.js';
import { createRng } from './rng.js';

export function createWindSchedule(seed = 1) {
  const rng = createRng((seed ^ 0x9e3779b9) >>> 0);
  const count = 13;
  const step = MATCH_SECONDS_TOTAL / (count - 1);
  const segments = [];

  for (let i = 0; i < count; i++) {
    const time = i * step;
    const isGustWindow = i === 3 || i === 5 || i === 8 || i === 10;
    const strength = isGustWindow
      ? rng.range(2.55, 3.0)
      : rng.range(0.65, 2.25);
    const crossSwirl = rng.range(-0.85, 0.85);
    segments.push({ time, strength, crossSwirl });
  }
  return segments;
}

export function sampleWindAt(schedule, matchTimeSec) {
  const clamped = Math.max(0, Math.min(MATCH_SECONDS_TOTAL, matchTimeSec));
  const dirX = clamped < HALF_SECONDS ? 1 : -1;

  if (!schedule || schedule.length === 0) {
    return buildWindState(dirX, 1.5, 0.0);
  }

  let prev = schedule[0];
  let next = schedule[schedule.length - 1];
  for (let i = 0; i < schedule.length - 1; i++) {
    if (clamped >= schedule[i].time && clamped <= schedule[i + 1].time) {
      prev = schedule[i];
      next = schedule[i + 1];
      break;
    }
  }

  const span = Math.max(1, next.time - prev.time);
  const rawT = Math.max(0, Math.min(1, (clamped - prev.time) / span));
  const smoothT = rawT * rawT * (3 - 2 * rawT);

  const strength = prev.strength + (next.strength - prev.strength) * smoothT;
  const crossSwirl = prev.crossSwirl + (next.crossSwirl - prev.crossSwirl) * smoothT;

  return buildWindState(dirX, strength, crossSwirl);
}

export function buildWindState(dirX, strength, crossSwirl = 0) {
  const clampedStrength = Math.max(0, Math.min(3, strength));
  const level =
    clampedStrength < 0.35
      ? 0
      : clampedStrength < 1.35
        ? 1
        : clampedStrength < 2.35
          ? 2
          : 3;
  const kmh = Math.round(clampedStrength * 15);
  const isGust = clampedStrength >= 2.45;

  return {
    dirX: dirX >= 0 ? 1 : -1,
    strength: clampedStrength,
    level,
    kmh,
    isGust,
    crossSwirl,
  };
}

export function computeWindAcceleration(ballY, windState) {
  if (!windState || windState.strength <= 0.001) {
    return { ax: 0, az: 0, heightFactor: 0 };
  }

  const airborneHeight = ballY - BALL_RADIUS;
  const heightFactor =
    airborneHeight <= 0.15
      ? WIND_GROUND_FACTOR
      : 0.25 + 0.75 * Math.min(1, airborneHeight / WIND_HEIGHT_FULL);

  const ax = windState.dirX * windState.strength * WIND_ACCEL_X * heightFactor;
  const az = windState.crossSwirl * windState.strength * WIND_CROSS_Z * heightFactor;

  return { ax, az, heightFactor };
}

export function classifyGoalWind(attackDir, windState) {
  const withWind = attackDir * windState.dirX > 0;
  if (withWind) {
    return { points: 1, mode: 'with', label: 'WITH THE WIND +1' };
  }
  return { points: 2, mode: 'against', label: 'AGAINST THE WIND 2x!' };
}
