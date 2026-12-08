// Ball aerodynamics under storm wind, wet-pitch bounces, player kinematics, and goal detection.

import {
  AIR_DRAG,
  BALL_BOUNCE_Y,
  BALL_RADIUS,
  GOAL_DEPTH,
  GOAL_HALF_W,
  GOAL_HEIGHT,
  GRAVITY,
  GROUND_DRAG,
  PITCH_HALF_X,
  PITCH_HALF_Z,
  PLAYER_BASE_SPEED,
  PLAYER_SPRINT_MULT,
  PLAYER_TIRED_MULT,
  STAMINA_DRAIN_PER_SEC,
  STAMINA_REGEN_PER_SEC,
  TIRED_THRESHOLD,
  WET_BOUNCE_SKIP,
} from './constants.js';
import { computeWindAcceleration } from './wind.js';

export function createBall() {
  return {
    x: 0,
    y: BALL_RADIUS,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    spinX: 0,
    spinZ: 0,
    lastTouchTeam: null,
    lastTouchPlayer: null,
    kickKind: 'ground',
    againstWindKick: false,
    airborneTime: 0,
    justBounced: false,
    bouncePos: { x: 0, z: 0 },
    trail: [],
    trailTick: 0,
  };
}

export function resetBallToCenter(ball) {
  ball.x = 0;
  ball.y = BALL_RADIUS;
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.spinX = 0;
  ball.spinZ = 0;
  ball.airborneTime = 0;
  ball.justBounced = false;
  ball.trail = [];
  ball.trailTick = 0;
}

export function stepBallPhysics(ball, windState, dt) {
  ball.justBounced = false;

  const { ax, az } = computeWindAcceleration(ball.y, windState);
  const onGround = ball.y <= BALL_RADIUS + 0.04 && Math.abs(ball.vy) < 0.8;

  ball.vx += ax * dt;
  ball.vz += az * dt;

  if (!onGround) {
    ball.vy -= GRAVITY * dt;
    ball.airborneTime += dt;
  } else {
    ball.vy = 0;
    ball.y = BALL_RADIUS;
    ball.airborneTime = 0;
  }

  const drag = Math.pow(onGround ? GROUND_DRAG : AIR_DRAG, dt * 60);
  ball.vx *= drag;
  ball.vz *= drag;

  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;

  // Wet pitch bounce with hydroplane skip
  if (ball.y < BALL_RADIUS) {
    ball.y = BALL_RADIUS;
    if (ball.vy < -2.4) {
      ball.vy = -ball.vy * BALL_BOUNCE_Y;
      ball.vx *= WET_BOUNCE_SKIP;
      ball.vz *= WET_BOUNCE_SKIP;
      ball.justBounced = true;
      ball.bouncePos.x = ball.x;
      ball.bouncePos.z = ball.z;
    } else {
      ball.vy = 0;
    }
  }

  // Goalpost & crossbar collisions
  const postRadius = 0.24;
  for (const goalSign of [-1, 1]) {
    const goalX = goalSign * PITCH_HALF_X;
    for (const postSign of [-1, 1]) {
      const postZ = postSign * GOAL_HALF_W;
      if (ball.y < GOAL_HEIGHT + BALL_RADIUS) {
        const dx = ball.x - goalX;
        const dz = ball.z - postZ;
        const dist = Math.hypot(dx, dz);
        const minDist = BALL_RADIUS + postRadius;
        if (dist > 0.0001 && dist < minDist) {
          const nx = dx / dist;
          const nz = dz / dist;
          ball.x = goalX + nx * minDist;
          ball.z = postZ + nz * minDist;
          const dot = ball.vx * nx + ball.vz * nz;
          if (dot < 0) {
            ball.vx -= 1.75 * dot * nx;
            ball.vz -= 1.75 * dot * nz;
          }
        }
      }
    }

    // Crossbar
    if (Math.abs(ball.z) <= GOAL_HALF_W + BALL_RADIUS) {
      const dx = ball.x - goalX;
      const dy = ball.y - GOAL_HEIGHT;
      const dist = Math.hypot(dx, dy);
      const minDist = BALL_RADIUS + postRadius;
      if (dist > 0.0001 && dist < minDist) {
        const nx = dx / dist;
        const ny = dy / dist;
        ball.x = goalX + nx * minDist;
        ball.y = GOAL_HEIGHT + ny * minDist;
        const dot = ball.vx * nx + ball.vy * ny;
        if (dot < 0) {
          ball.vx -= 1.75 * dot * nx;
          ball.vy -= 1.75 * dot * ny;
        }
      }
    }

    // Net containment once inside the goal mouth
    const inGoalZ = Math.abs(ball.z) < GOAL_HALF_W;
    const inGoalY = ball.y < GOAL_HEIGHT;
    const pastLine = goalSign > 0 ? ball.x > PITCH_HALF_X : ball.x < -PITCH_HALF_X;
    if (pastLine && inGoalZ && inGoalY) {
      const backX = goalSign * (PITCH_HALF_X + GOAL_DEPTH - BALL_RADIUS);
      if ((goalSign > 0 && ball.x > backX) || (goalSign < 0 && ball.x < backX)) {
        ball.x = backX;
        ball.vx *= -0.25;
        ball.vz *= 0.45;
      }
      if (Math.abs(ball.z) > GOAL_HALF_W - BALL_RADIUS) {
        ball.z = Math.sign(ball.z) * (GOAL_HALF_W - BALL_RADIUS);
        ball.vz *= -0.3;
      }
    }
  }

  // Touchline & endline soft containment so play stays fast and continuous
  const inGoalMouthZ = Math.abs(ball.z) < GOAL_HALF_W - 0.15 && ball.y < GOAL_HEIGHT;
  if (!inGoalMouthZ) {
    if (ball.x > PITCH_HALF_X - BALL_RADIUS) {
      ball.x = PITCH_HALF_X - BALL_RADIUS;
      ball.vx = -Math.abs(ball.vx) * 0.62;
    } else if (ball.x < -PITCH_HALF_X + BALL_RADIUS) {
      ball.x = -PITCH_HALF_X + BALL_RADIUS;
      ball.vx = Math.abs(ball.vx) * 0.62;
    }
  }

  if (ball.z > PITCH_HALF_Z - BALL_RADIUS) {
    ball.z = PITCH_HALF_Z - BALL_RADIUS;
    ball.vz = -Math.abs(ball.vz) * 0.68;
  } else if (ball.z < -PITCH_HALF_Z + BALL_RADIUS) {
    ball.z = -PITCH_HALF_Z + BALL_RADIUS;
    ball.vz = Math.abs(ball.vz) * 0.68;
  }

  // Record glowing trail sample points along real physics trajectory
  const speed = Math.hypot(ball.vx, ball.vy, ball.vz);
  ball.trailTick += dt;
  if (speed > 4.5 || ball.y > BALL_RADIUS + 0.25) {
    if (ball.trailTick >= 0.024) {
      ball.trailTick = 0;
      ball.trail.push({
        x: ball.x,
        y: ball.y,
        z: ball.z,
        speed,
        againstWind: ball.againstWindKick,
        kind: ball.kickKind,
      });
      if (ball.trail.length > 38) {
        ball.trail.shift();
      }
    }
  } else if (ball.trail.length > 0 && ball.trailTick >= 0.05) {
    ball.trailTick = 0;
    ball.trail.shift();
  }
}

export function performKick(ball, kicker, dirX, dirZ, kind, windState) {
  const len = Math.hypot(dirX, dirZ) || 1;
  const nx = dirX / len;
  const nz = dirZ / len;

  const isVolley = ball.y > BALL_RADIUS + 0.36;
  let horizSpeed = 23.0;
  let vertSpeed = 0.6;

  if (kind === 'loft') {
    horizSpeed = 18.8;
    vertSpeed = 11.8;
  } else if (kind === 'shoot') {
    horizSpeed = isVolley ? 29.5 : 26.2;
    vertSpeed = isVolley ? 6.4 : 5.3;
  } else if (kind === 'clear') {
    horizSpeed = 21.5;
    vertSpeed = 9.5;
  }

  ball.vx = nx * horizSpeed;
  ball.vz = nz * horizSpeed;
  ball.vy = Math.max(ball.vy * 0.2, 0) + vertSpeed;
  ball.lastTouchTeam = kicker.team;
  ball.lastTouchPlayer = kicker;
  ball.kickKind = kind;
  ball.againstWindKick = nx * windState.dirX < -0.15;
  ball.trail = [{
    x: ball.x,
    y: ball.y,
    z: ball.z,
    speed: Math.hypot(ball.vx, ball.vy, ball.vz),
    againstWind: ball.againstWindKick,
    kind,
  }];
  ball.trailTick = 0;

  kicker.kickTimer = 0.26;
  kicker.kickCooldown = 0.28;
}

export function detectGoal(ball) {
  const inMouthZ = Math.abs(ball.z) < GOAL_HALF_W - 0.12;
  const inMouthY = ball.y < GOAL_HEIGHT - 0.05;
  if (!inMouthZ || !inMouthY) return null;

  if (ball.x > PITCH_HALF_X + BALL_RADIUS * 0.45) {
    return 'home';
  }
  if (ball.x < -PITCH_HALF_X - BALL_RADIUS * 0.45) {
    return 'away';
  }
  return null;
}

export function stepPlayerMovement(player, moveX, moveZ, sprinting, dt) {
  const mag = Math.hypot(moveX, moveZ);
  const nx = mag > 0.001 ? moveX / mag : 0;
  const nz = mag > 0.001 ? moveZ / mag : 0;
  const moving = mag > 0.05;

  const canSprint = sprinting && moving && player.stamina > 2;
  if (canSprint) {
    player.stamina = Math.max(0, player.stamina - STAMINA_DRAIN_PER_SEC * dt);
  } else {
    player.stamina = Math.min(100, player.stamina + STAMINA_REGEN_PER_SEC * dt);
  }

  const tiredMult = player.stamina <= TIRED_THRESHOLD ? PLAYER_TIRED_MULT : 1.0;
  const sprintMult = canSprint ? PLAYER_SPRINT_MULT : 1.0;
  const targetSpeed = moving ? PLAYER_BASE_SPEED * sprintMult * tiredMult : 0;

  const targetVx = nx * targetSpeed;
  const targetVz = nz * targetSpeed;
  const accel = moving ? 12.5 : 10.0;
  const blend = Math.min(1, accel * dt);

  player.vx += (targetVx - player.vx) * blend;
  player.vz += (targetVz - player.vz) * blend;
  player.x += player.vx * dt;
  player.z += player.vz * dt;

  player.x = Math.max(-PITCH_HALF_X - 1.5, Math.min(PITCH_HALF_X + 1.5, player.x));
  player.z = Math.max(-PITCH_HALF_Z - 1.2, Math.min(PITCH_HALF_Z + 1.2, player.z));

  const actualSpeed = Math.hypot(player.vx, player.vz);
  if (actualSpeed > 0.45) {
    const targetYaw = Math.atan2(player.vx, player.vz);
    let diff = targetYaw - player.yaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    player.yaw += diff * Math.min(1, 12 * dt);
    player.stridePhase += actualSpeed * dt * 1.45;
  }

  if (player.kickTimer > 0) player.kickTimer = Math.max(0, player.kickTimer - dt);
  if (player.kickCooldown > 0) player.kickCooldown = Math.max(0, player.kickCooldown - dt);
  if (player.tackleTimer > 0) player.tackleTimer = Math.max(0, player.tackleTimer - dt);
  if (player.diveTimer > 0) player.diveTimer = Math.max(0, player.diveTimer - dt);
}
