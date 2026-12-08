// 7v7 tactical AI for goalkeepers, outfield positioning, pressing, passing, and wind-aware shooting.

import {
  GOAL_HALF_W,
  PITCH_HALF_X,
  PITCH_HALF_Z,
  PLAYER_CONTROL_RADIUS,
} from './constants.js';

export function computeAiControl(player, teammates, opponents, ball, windState, rng, isControlledHome, pressActive) {
  player.pressRing = false;

  if (isControlledHome) {
    return null;
  }

  const attackDir = player.attackDir;
  const targetGoalX = attackDir * PITCH_HALF_X;
  const ownGoalX = -attackDir * PITCH_HALF_X;

  if (player.role === 'GK') {
    const goalLineX = ownGoalX + attackDir * 1.9;
    const clampedZ = Math.max(-GOAL_HALF_W + 0.6, Math.min(GOAL_HALF_W - 0.6, ball.z * 0.52));
    const dxToBall = ball.x - player.x;
    const dzToBall = ball.z - player.z;
    const distToBall = Math.hypot(dxToBall, dzToBall);

    // Dive when a fast shot approaches the box
    const ballMovingTowardOwn = ball.vx * attackDir < -12;
    if (
      ballMovingTowardOwn &&
      Math.abs(ball.x - ownGoalX) < 13 &&
      Math.abs(ball.z) < GOAL_HALF_W + 2 &&
      player.diveTimer <= 0
    ) {
      player.diveTimer = 0.45;
      player.diveDir = Math.sign(ball.z - player.z) || 1;
    }

    if (distToBall < PLAYER_CONTROL_RADIUS + 0.35 && player.kickCooldown <= 0 && ball.y < 2.2) {
      return {
        moveX: goalLineX - player.x,
        moveZ: clampedZ - player.z,
        sprint: false,
        action: { kind: 'clear', dirX: attackDir, dirZ: rng.range(-0.35, 0.35) },
      };
    }

    const stepOut = Math.abs(ball.x - ownGoalX) < 9 ? attackDir * 1.8 : 0;
    return {
      moveX: goalLineX + stepOut - player.x,
      moveZ: clampedZ - player.z,
      sprint: distToBall < 8,
      action: null,
    };
  }

  // Outfield AI
  const distToBall = Math.hypot(ball.x - player.x, ball.z - player.z);
  const closestTeammate = findClosestOutfielder(teammates, ball);
  const isClosestChaser = closestTeammate === player;

  // Support press when human presses E or AI team does not have ball
  const ballOwnedByUs = ball.lastTouchTeam === player.team;
  const shouldPress =
    (player.team === 'home' && pressActive && isClosestChaser) ||
    (!ballOwnedByUs && isClosestChaser);

  if (shouldPress) {
    player.pressRing = true;
  }

  // Kick decision if close enough to the ball
  if (distToBall < PLAYER_CONTROL_RADIUS && ball.y < 1.9 && player.kickCooldown <= 0) {
    const action = chooseBallAction(player, teammates, opponents, ball, windState, rng, targetGoalX);
    if (action) {
      return {
        moveX: action.dirX,
        moveZ: action.dirZ,
        sprint: false,
        action,
      };
    }
  }

  if (isClosestChaser || shouldPress) {
    const leadX = ball.x + ball.vx * 0.16;
    const leadZ = ball.z + ball.vz * 0.16;
    return {
      moveX: leadX - player.x,
      moveZ: leadZ - player.z,
      sprint: distToBall > 3.2 && player.stamina > 25,
      action: null,
    };
  }

  // Tactical support shape shifting with ball position
  const ballNormX = ball.x / PITCH_HALF_X;
  const shiftX = ballNormX * 0.36;
  const anchorX = Math.max(-0.84, Math.min(0.84, player.homeBaseX + shiftX)) * PITCH_HALF_X;
  const anchorZ = Math.max(-0.85, Math.min(0.85, player.homeBaseZ + (ball.z / PITCH_HALF_Z) * 0.22)) * PITCH_HALF_Z;

  const dx = anchorX - player.x;
  const dz = anchorZ - player.z;
  const dist = Math.hypot(dx, dz);

  return {
    moveX: dist > 1.2 ? dx : 0,
    moveZ: dist > 1.2 ? dz : 0,
    sprint: dist > 10 && player.stamina > 45,
    action: null,
  };
}

function findClosestOutfielder(players, ball) {
  let best = null;
  let bestDist = Infinity;
  for (const p of players) {
    if (p.role === 'GK') continue;
    const d = Math.hypot(ball.x - p.x, ball.z - p.z);
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  return best;
}

function chooseBallAction(player, teammates, opponents, ball, windState, rng, targetGoalX) {
  const distGoal = Math.hypot(targetGoalX - player.x, -player.z);
  const attackDir = player.attackDir;

  // Shoot if within striking range
  if (distGoal < 23 && (targetGoalX - player.x) * attackDir > 2) {
    const aimZ = rng.range(-GOAL_HALF_W * 0.72, GOAL_HALF_W * 0.72);
    // Slight wind compensation on Z
    const compZ = aimZ - windState.crossSwirl * windState.strength * 0.45;
    return {
      kind: 'shoot',
      dirX: targetGoalX - player.x,
      dirZ: compZ - player.z,
    };
  }

  // Check if an opponent is pressing nearby -> pass to an open forward teammate
  let nearestOpp = Infinity;
  for (const opp of opponents) {
    const d = Math.hypot(opp.x - player.x, opp.z - player.z);
    if (d < nearestOpp) nearestOpp = d;
  }

  const bestTarget = findOpenTeammate(player, teammates, opponents, attackDir);
  if (bestTarget && (nearestOpp < 4.5 || rng.chance(0.32))) {
    const passDist = Math.hypot(bestTarget.x - player.x, bestTarget.z - player.z);
    const tailwindAssist = attackDir * windState.dirX > 0;
    const useLoft = passDist > 14 && (tailwindAssist || Math.abs(player.z) > 10) && rng.chance(0.45);
    return {
      kind: useLoft ? 'loft' : 'ground',
      dirX: bestTarget.x + bestTarget.vx * 0.28 - player.x,
      dirZ: bestTarget.z + bestTarget.vz * 0.28 - player.z,
    };
  }

  // Otherwise dribble forward toward goal space
  return null;
}

function findOpenTeammate(carrier, teammates, opponents, attackDir) {
  let best = null;
  let bestScore = -Infinity;
  for (const mate of teammates) {
    if (mate === carrier || mate.role === 'GK') continue;
    const forward = (mate.x - carrier.x) * attackDir;
    const dist = Math.hypot(mate.x - carrier.x, mate.z - carrier.z);
    if (dist < 4 || dist > 30) continue;

    let minOppDist = Infinity;
    for (const opp of opponents) {
      const d = Math.hypot(opp.x - mate.x, opp.z - mate.z);
      if (d < minOppDist) minOppDist = d;
    }

    const score = forward * 0.9 + Math.min(minOppDist, 8) * 1.4 - Math.abs(dist - 14) * 0.25;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}
