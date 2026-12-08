// Full 7v7 match state machine, stats tracking, player switching, and wind-scored goals.

import { computeAiControl } from './ai.js';
import {
  CLOCK_SCALE,
  HALF_SECONDS,
  MATCH_SECONDS_TOTAL,
  PITCH_HALF_X,
  PITCH_HALF_Z,
  PLAYER_CONTROL_RADIUS,
  TEAMS,
} from './constants.js';
import {
  createBall,
  detectGoal,
  performKick,
  resetBallToCenter,
  stepBallPhysics,
  stepPlayerMovement,
} from './physics.js';
import { createRng } from './rng.js';
import { classifyGoalWind, createWindSchedule, sampleWindAt } from './wind.js';

function buildTeamPlayers(teamDef) {
  return teamDef.roster.map((entry, idx) => ({
    id: `${teamDef.id}-${idx}`,
    team: teamDef.id,
    index: idx,
    number: entry.number,
    name: entry.name,
    role: entry.role,
    attackDir: teamDef.attackDir,
    homeBaseX: entry.baseX,
    homeBaseZ: entry.baseZ,
    x: entry.baseX * PITCH_HALF_X,
    z: entry.baseZ * PITCH_HALF_Z,
    vx: 0,
    vz: 0,
    yaw: teamDef.attackDir > 0 ? Math.PI * 0.5 : -Math.PI * 0.5,
    stamina: 100,
    stridePhase: 0,
    kickTimer: 0,
    kickCooldown: 0,
    tackleTimer: 0,
    diveTimer: 0,
    diveDir: 1,
    pressRing: false,
  }));
}

function emptyTeamStats() {
  return {
    goalsTotal: 0,
    goalsWithWind: 0,
    goalsAgainstWind: 0,
    points: 0,
    shots: 0,
    shotsOnTarget: 0,
    passesAttempted: 0,
    passesCompleted: 0,
    possessionTime: 0,
    windBentCrosses: 0,
    tacklesWon: 0,
  };
}

export class MatchSimulation {
  constructor(seed = 1) {
    this.seed = seed;
    this.resetMatch(seed);
  }

  resetMatch(seed = this.seed) {
    this.seed = seed;
    this.rng = createRng(seed);
    this.windSchedule = createWindSchedule(seed);
    this.phase = 'kickoff';
    this.paused = false;
    this.matchTime = 0;
    this.half = 1;
    this.phaseTimer = 0;
    this.score = { home: 0, away: 0 };
    this.windState = sampleWindAt(this.windSchedule, 0);
    this.eventBanner = { text: '', tone: 'gust', timer: 0 };
    this.crowdExcitement = 0.25;
    this.goalNetRipple = { home: 0, away: 0 };
    this.lastGustAnnounced = false;
    this.halftimeDone = false;

    this.ball = createBall();
    this.homePlayers = buildTeamPlayers(TEAMS.home);
    this.awayPlayers = buildTeamPlayers(TEAMS.away);
    this.activeHomeIndex = 6; // #9 D. Kael

    this.stats = {
      home: emptyTeamStats(),
      away: emptyTeamStats(),
      goalLog: [],
    };
    this.possessionOwner = 'home';
    this.pendingPassTeam = null;
    this.resetPositions();
  }

  resetPositions() {
    resetBallToCenter(this.ball);
    for (const p of this.homePlayers) {
      p.x = p.homeBaseX * PITCH_HALF_X;
      p.z = p.homeBaseZ * PITCH_HALF_Z;
      p.vx = 0;
      p.vz = 0;
      p.yaw = Math.PI * 0.5;
      p.diveTimer = 0;
    }
    for (const p of this.awayPlayers) {
      p.x = p.homeBaseX * PITCH_HALF_X;
      p.z = p.homeBaseZ * PITCH_HALF_Z;
      p.vx = 0;
      p.vz = 0;
      p.yaw = -Math.PI * 0.5;
      p.diveTimer = 0;
    }
  }

  startPlay() {
    if (this.phase === 'kickoff' || this.phase === 'halftime') {
      this.phase = 'playing';
      this.eventBanner = {
        text: this.half === 2 ? '2ND HALF · WIND REVERSED!' : 'KICK OFF · TEMPEST BOWL',
        tone: 'info',
        timer: 2.2,
      };
      return true;
    }
    if (this.phase === 'fulltime') {
      this.resetMatch(this.seed + 1);
      this.phase = 'playing';
      return true;
    }
    return false;
  }

  togglePause() {
    if (this.phase === 'playing') {
      this.paused = !this.paused;
    }
  }

  switchActivePlayer() {
    let bestIdx = this.activeHomeIndex;
    let bestDist = Infinity;
    for (let i = 1; i < this.homePlayers.length; i++) {
      if (i === this.activeHomeIndex) continue;
      const p = this.homePlayers[i];
      const d = Math.hypot(p.x - this.ball.x, p.z - this.ball.z);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
    this.activeHomeIndex = bestIdx;
  }

  getActivePlayer() {
    return this.homePlayers[this.activeHomeIndex] ?? this.homePlayers[6];
  }

  step(dt, input) {
    const events = {
      kicked: null,
      goal: null,
      bounced: false,
      whistle: false,
    };

    if (this.paused) return events;

    if (this.eventBanner.timer > 0) {
      this.eventBanner.timer = Math.max(0, this.eventBanner.timer - dt);
    }
    this.crowdExcitement = Math.max(0.22, this.crowdExcitement - dt * 0.18);
    this.goalNetRipple.home = Math.max(0, this.goalNetRipple.home - dt * 1.4);
    this.goalNetRipple.away = Math.max(0, this.goalNetRipple.away - dt * 1.4);

    if (this.phase === 'kickoff' || this.phase === 'fulltime') {
      return events;
    }

    if (this.phase === 'halftime') {
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) {
        this.resetPositions();
        this.phase = 'playing';
        this.eventBanner = { text: '2ND HALF · WIND REVERSED!', tone: 'gust', timer: 2.6 };
        events.whistle = true;
      }
      return events;
    }

    if (this.phase === 'goal') {
      stepBallPhysics(this.ball, this.windState, dt);
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) {
        this.resetPositions();
        this.phase = 'playing';
      }
      return events;
    }

    // Advance match clock and wind schedule
    this.matchTime = Math.min(MATCH_SECONDS_TOTAL, this.matchTime + dt * CLOCK_SCALE);
    this.windState = sampleWindAt(this.windSchedule, this.matchTime);

    if (!this.halftimeDone && this.matchTime >= HALF_SECONDS) {
      this.halftimeDone = true;
      this.half = 2;
      this.phase = 'halftime';
      this.phaseTimer = 2.0;
      this.eventBanner = { text: 'HALF TIME · WIND SHIFTING', tone: 'info', timer: 2.2 };
      events.whistle = true;
      return events;
    }

    if (this.matchTime >= MATCH_SECONDS_TOTAL) {
      this.phase = 'fulltime';
      this.eventBanner = { text: 'FULL TIME', tone: 'info', timer: 4.0 };
      events.whistle = true;
      return events;
    }

    if (this.windState.isGust && !this.lastGustAnnounced) {
      this.lastGustAnnounced = true;
      this.eventBanner = { text: 'WIND GUST!', tone: 'gust', timer: 2.4 };
    } else if (!this.windState.isGust) {
      this.lastGustAnnounced = false;
    }

    if (input.switchRequested) {
      this.switchActivePlayer();
    }

    // Human controlled player input
    const controlled = this.getActivePlayer();
    const distHumanBall = Math.hypot(this.ball.x - controlled.x, this.ball.z - controlled.z);

    if (input.press && controlled.tackleTimer <= 0) {
      controlled.tackleTimer = 0.35;
      if (distHumanBall < PLAYER_CONTROL_RADIUS + 0.5 && this.ball.lastTouchTeam === 'away') {
        this.stats.home.tacklesWon += 1;
        this.ball.vx = controlled.vx * 0.5 + input.aimDirX * 7;
        this.ball.vz = controlled.vz * 0.5 + input.aimDirZ * 7;
        this.ball.lastTouchTeam = 'home';
        this.ball.lastTouchPlayer = controlled;
      }
    }
    controlled.pressRing = Boolean(input.press);

    if (input.kickKind && distHumanBall < PLAYER_CONTROL_RADIUS + 0.35 && controlled.kickCooldown <= 0 && this.ball.y < 2.2) {
      this.applyKickWithStats(controlled, input.aimDirX, input.aimDirZ, input.kickKind);
      events.kicked = input.kickKind;
    }

    stepPlayerMovement(controlled, input.moveX, input.moveZ, input.sprint, dt);

    // Step all AI players (home teammates + all away players)
    this.stepTeamAi(this.homePlayers, this.awayPlayers, controlled, Boolean(input.press), dt, events);
    this.stepTeamAi(this.awayPlayers, this.homePlayers, null, false, dt, events);

    // Ball-to-player touch / dribble collision
    this.handleBallTouches();

    // Step ball physics under real storm wind
    stepBallPhysics(this.ball, this.windState, dt);
    if (this.ball.justBounced) {
      events.bounced = true;
    }

    // Possession time accounting
    this.stats[this.possessionOwner].possessionTime += dt;

    // Goal check
    const scoredTeam = detectGoal(this.ball);
    if (scoredTeam) {
      const teamDef = TEAMS[scoredTeam];
      const windAward = classifyGoalWind(teamDef.attackDir, this.windState);
      this.score[scoredTeam] += windAward.points;
      this.stats[scoredTeam].goalsTotal += 1;
      if (windAward.mode === 'against') {
        this.stats[scoredTeam].goalsAgainstWind += 1;
      } else {
        this.stats[scoredTeam].goalsWithWind += 1;
      }
      this.stats[scoredTeam].points += windAward.points;

      const scorer =
        this.ball.lastTouchTeam === scoredTeam && this.ball.lastTouchPlayer
          ? this.ball.lastTouchPlayer.name
          : teamDef.roster[6].name;
      const minute = Math.max(1, Math.min(90, Math.round(this.matchTime / 60)));
      this.stats.goalLog.push({
        minute,
        team: scoredTeam,
        scorer,
        points: windAward.points,
        mode: windAward.mode,
      });

      this.phase = 'goal';
      this.phaseTimer = 2.4;
      this.crowdExcitement = 1.0;
      this.goalNetRipple[scoredTeam === 'home' ? 'away' : 'home'] = 1.0;
      this.eventBanner = {
        text: windAward.label,
        tone: windAward.mode === 'against' ? 'double' : 'goal',
        timer: 2.6,
      };
      events.goal = { team: scoredTeam, ...windAward };
    }

    return events;
  }

  stepTeamAi(teammates, opponents, controlled, pressActive, dt, events) {
    for (const p of teammates) {
      const isHuman = p === controlled;
      const cmd = computeAiControl(
        p,
        teammates,
        opponents,
        this.ball,
        this.windState,
        this.rng,
        isHuman,
        pressActive,
      );
      if (!cmd) continue;
      if (cmd.action && p.kickCooldown <= 0) {
        this.applyKickWithStats(p, cmd.action.dirX, cmd.action.dirZ, cmd.action.kind);
        events.kicked = cmd.action.kind;
      }
      stepPlayerMovement(p, cmd.moveX, cmd.moveZ, cmd.sprint, dt);
    }
  }

  applyKickWithStats(kicker, dirX, dirZ, kind) {
    performKick(this.ball, kicker, dirX, dirZ, kind, this.windState);
    const s = this.stats[kicker.team];
    if (kind === 'shoot') {
      s.shots += 1;
      if (Math.abs(dirZ) < 12) s.shotsOnTarget += 1;
      this.pendingPassTeam = null;
    } else if (kind === 'ground' || kind === 'loft') {
      s.passesAttempted += 1;
      if (kind === 'loft' && this.windState.strength >= 1.5) {
        s.windBentCrosses += 1;
      }
      this.pendingPassTeam = kicker.team;
    }
    this.possessionOwner = kicker.team;
  }

  handleBallTouches() {
    if (this.ball.y > 1.45) return;

    const allPlayers = [...this.homePlayers, ...this.awayPlayers];
    for (const p of allPlayers) {
      if (p.kickCooldown > 0.14) continue;
      const dx = this.ball.x - p.x;
      const dz = this.ball.z - p.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.92) {
        if (this.pendingPassTeam === p.team && this.ball.lastTouchPlayer !== p) {
          this.stats[p.team].passesCompleted += 1;
          this.pendingPassTeam = null;
        } else if (this.pendingPassTeam && this.pendingPassTeam !== p.team) {
          this.pendingPassTeam = null;
        }

        if (this.ball.lastTouchTeam && this.ball.lastTouchTeam !== p.team && p.pressRing) {
          this.stats[p.team].tacklesWon += 1;
        }

        this.ball.lastTouchTeam = p.team;
        this.ball.lastTouchPlayer = p;
        this.possessionOwner = p.team;

        // Auto-switch to receiving MONSOON outfielder
        if (p.team === 'home' && p.role !== 'GK') {
          this.activeHomeIndex = p.index;
        }

        // Gentle dribble push in player facing direction
        const pushX = Math.sin(p.yaw);
        const pushZ = Math.cos(p.yaw);
        const speed = Math.hypot(p.vx, p.vz);
        if (speed > 0.8) {
          this.ball.vx = p.vx * 1.18 + pushX * 2.2;
          this.ball.vz = p.vz * 1.18 + pushZ * 2.2;
          this.ball.vy = Math.max(this.ball.vy, 0.25);
        } else {
          const nx = dist > 0.01 ? dx / dist : pushX;
          const nz = dist > 0.01 ? dz / dist : pushZ;
          this.ball.x = p.x + nx * 0.95;
          this.ball.z = p.z + nz * 0.95;
        }
        break;
      }
    }
  }
}
