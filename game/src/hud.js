// HUD controller: scoreboard, wind arrow/strength widget, stamina/tired meter, minimap with both goals, and modals.

import { GOAL_HALF_W, PENALTY_DEPTH, PENALTY_HALF_W, PITCH_HALF_X, PITCH_HALF_Z, TIRED_THRESHOLD } from './constants.js';

export function createHudController(onStartOrRematch) {
  const scoreEl = document.getElementById('score-text');
  const clockEl = document.getElementById('clock-text');
  const bannerEl = document.getElementById('event-banner');
  const windArrowSvg = document.getElementById('wind-arrow-svg');
  const windLabelEl = document.getElementById('wind-label');
  const windKmhEl = document.getElementById('wind-kmh');
  const wbars = [
    document.getElementById('wbar-1'),
    document.getElementById('wbar-2'),
    document.getElementById('wbar-3'),
  ];
  const pressPillEl = document.getElementById('press-pill');
  const playerNameEl = document.getElementById('player-name');
  const staminaTextEl = document.getElementById('stamina-text');
  const staminaFillEl = document.getElementById('stamina-fill');
  const minimap = document.getElementById('minimap');
  const mapCtx = minimap.getContext('2d');

  const kickoffModal = document.getElementById('kickoff-modal');
  const fulltimeModal = document.getElementById('fulltime-modal');
  const ftScoreEl = document.getElementById('ft-score');
  const ftScorersEl = document.getElementById('ft-scorers');
  const ftStatsEl = document.getElementById('ft-stats');

  document.getElementById('kickoff-btn').addEventListener('click', onStartOrRematch);
  document.getElementById('rematch-btn').addEventListener('click', onStartOrRematch);

  function formatClock(matchTimeSec) {
    const clamped = Math.max(0, Math.min(5400, Math.floor(matchTimeSec)));
    const mins = Math.floor(clamped / 60);
    const secs = clamped % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }

  function renderMinimap(sim) {
    const w = minimap.width;
    const h = minimap.height;
    mapCtx.clearRect(0, 0, w, h);

    // Wet pitch backdrop
    mapCtx.fillStyle = '#0c3b2c';
    mapCtx.fillRect(0, 0, w, h);

    const padX = 14;
    const padY = 10;
    const pw = w - padX * 2;
    const ph = h - padY * 2;

    const mx = (x) => padX + ((x + PITCH_HALF_X) / (PITCH_HALF_X * 2)) * pw;
    const mz = (z) => padY + ((z + PITCH_HALF_Z) / (PITCH_HALF_Z * 2)) * ph;

    // Turf stripes
    mapCtx.fillStyle = 'rgba(255, 255, 255, 0.04)';
    for (let i = 0; i < 8; i += 2) {
      mapCtx.fillRect(padX + (pw / 8) * i, padY, pw / 8, ph);
    }

    // Pitch lines
    mapCtx.strokeStyle = 'rgba(220, 248, 255, 0.72)';
    mapCtx.lineWidth = 1.25;
    mapCtx.strokeRect(padX, padY, pw, ph);
    mapCtx.beginPath();
    mapCtx.moveTo(mx(0), padY);
    mapCtx.lineTo(mx(0), padY + ph);
    mapCtx.stroke();

    mapCtx.beginPath();
    mapCtx.arc(mx(0), mz(0), 12, 0, Math.PI * 2);
    mapCtx.stroke();

    // Penalty boxes & BOTH goals clearly highlighted
    const boxW = (PENALTY_DEPTH / (PITCH_HALF_X * 2)) * pw;
    const boxH = ((PENALTY_HALF_W * 2) / (PITCH_HALF_Z * 2)) * ph;
    mapCtx.strokeRect(padX, mz(-PENALTY_HALF_W), boxW, boxH);
    mapCtx.strokeRect(padX + pw - boxW, mz(-PENALTY_HALF_W), boxW, boxH);

    const goalTop = mz(-GOAL_HALF_W);
    const goalH = ((GOAL_HALF_W * 2) / (PITCH_HALF_Z * 2)) * ph;
    mapCtx.fillStyle = '#00f5d4';
    mapCtx.fillRect(padX - 6, goalTop, 6, goalH);
    mapCtx.strokeStyle = '#ffffff';
    mapCtx.strokeRect(padX - 6, goalTop, 6, goalH);

    mapCtx.fillStyle = '#ffaa2b';
    mapCtx.fillRect(padX + pw, goalTop, 6, goalH);
    mapCtx.strokeRect(padX + pw, goalTop, 6, goalH);

    // Subtle wind direction chevrons across center
    const wDir = sim.windState.dirX;
    mapCtx.strokeStyle = 'rgba(92, 244, 255, 0.42)';
    mapCtx.lineWidth = 1.6;
    for (const cx of [w * 0.36, w * 0.5, w * 0.64]) {
      mapCtx.beginPath();
      mapCtx.moveTo(cx - 4 * wDir, h * 0.5 - 4);
      mapCtx.lineTo(cx + 3 * wDir, h * 0.5);
      mapCtx.lineTo(cx - 4 * wDir, h * 0.5 + 4);
      mapCtx.stroke();
    }

    // Players
    for (const p of sim.homePlayers) {
      mapCtx.fillStyle = p.role === 'GK' ? '#c77dff' : '#00e6cf';
      mapCtx.beginPath();
      mapCtx.arc(mx(p.x), mz(p.z), 3.3, 0, Math.PI * 2);
      mapCtx.fill();
    }
    for (const p of sim.awayPlayers) {
      mapCtx.fillStyle = p.role === 'GK' ? '#e2e8f0' : '#ff9f1c';
      mapCtx.beginPath();
      mapCtx.arc(mx(p.x), mz(p.z), 3.3, 0, Math.PI * 2);
      mapCtx.fill();
    }

    // Ball trail & ball
    const trail = sim.ball.trail ?? [];
    if (trail.length > 1) {
      mapCtx.strokeStyle = sim.ball.againstWindKick ? 'rgba(255, 212, 59, 0.85)' : 'rgba(92, 244, 255, 0.85)';
      mapCtx.lineWidth = 1.8;
      mapCtx.beginPath();
      for (let i = 0; i < trail.length; i++) {
        const pt = trail[i];
        if (i === 0) mapCtx.moveTo(mx(pt.x), mz(pt.z));
        else mapCtx.lineTo(mx(pt.x), mz(pt.z));
      }
      mapCtx.stroke();
    }
    mapCtx.fillStyle = '#ffffff';
    mapCtx.beginPath();
    mapCtx.arc(mx(sim.ball.x), mz(sim.ball.z), 3.6, 0, Math.PI * 2);
    mapCtx.fill();
  }

  function renderFulltimeStats(sim) {
    ftScoreEl.textContent = `${sim.score.home} – ${sim.score.away}`;

    const homeGoals = sim.stats.goalLog.filter((g) => g.team === 'home');
    const awayGoals = sim.stats.goalLog.filter((g) => g.team === 'away');
    const rows = Math.max(homeGoals.length, awayGoals.length, 1);

    let scorerHtml = '';
    for (let i = 0; i < rows; i++) {
      const hg = homeGoals[i];
      const ag = awayGoals[i];
      scorerHtml += `<div class="scorer-line">${
        hg
          ? `${hg.scorer} ${hg.minute}' <span class="${hg.mode === 'against' ? 'tag-against' : 'tag-with'}">(+${hg.points} ${hg.mode === 'against' ? 'AGAINST' : 'WIND'})</span>`
          : '&nbsp;'
      }</div>`;
      scorerHtml += `<div class="scorer-line scorer-right">${
        ag
          ? `${ag.scorer} ${ag.minute}' <span class="${ag.mode === 'against' ? 'tag-against' : 'tag-with'}">(+${ag.points} ${ag.mode === 'against' ? 'AGAINST' : 'WIND'})</span>`
          : '&nbsp;'
      }</div>`;
    }
    ftScorersEl.innerHTML = scorerHtml;

    const hs = sim.stats.home;
    const as = sim.stats.away;
    const totalPoss = Math.max(1, hs.possessionTime + as.possessionTime);
    const homePoss = Math.round((hs.possessionTime / totalPoss) * 100);
    const awayPoss = 100 - homePoss;

    const homePassPct = hs.passesAttempted > 0 ? Math.round((hs.passesCompleted / hs.passesAttempted) * 100) : 0;
    const awayPassPct = as.passesAttempted > 0 ? Math.round((as.passesCompleted / as.passesAttempted) * 100) : 0;

    const statItems = [
      {
        label: 'Goals (With / Against Wind)',
        left: `${hs.goalsTotal} (${hs.goalsWithWind}/${hs.goalsAgainstWind}) = ${hs.points} pts`,
        right: `${as.goalsTotal} (${as.goalsWithWind}/${as.goalsAgainstWind}) = ${as.points} pts`,
        lVal: hs.points,
        rVal: as.points,
      },
      {
        label: 'Possession',
        left: `${homePoss}%`,
        right: `${awayPoss}%`,
        lVal: homePoss,
        rVal: awayPoss,
      },
      {
        label: 'Shots',
        left: `${hs.shots}`,
        right: `${as.shots}`,
        lVal: hs.shots,
        rVal: as.shots,
      },
      {
        label: 'Passes Completed',
        left: `${hs.passesCompleted}/${hs.passesAttempted} (${homePassPct}%)`,
        right: `${as.passesCompleted}/${as.passesAttempted} (${awayPassPct}%)`,
        lVal: hs.passesCompleted,
        rVal: as.passesCompleted,
      },
      {
        label: 'Wind-Bent Crosses',
        left: `${hs.windBentCrosses ?? 0}`,
        right: `${as.windBentCrosses ?? 0}`,
        lVal: hs.windBentCrosses ?? 0,
        rVal: as.windBentCrosses ?? 0,
      },
    ];

    ftStatsEl.innerHTML = statItems
      .map((item) => {
        const sum = Math.max(1, item.lVal + item.rVal);
        const lPct = Math.round((item.lVal / sum) * 100);
        const rPct = 100 - lPct;
        return `
          <div class="stat-row">
            <div class="stat-labels">
              <span>${item.left}</span>
              <span class="stat-name">${item.label}</span>
              <span>${item.right}</span>
            </div>
            <div class="stat-bar-bg">
              <div class="bar-home" style="width:${lPct}%"></div>
              <div class="bar-away" style="width:${rPct}%"></div>
            </div>
          </div>
        `;
      })
      .join('');
  }

  function update(sim, inputPress) {
    scoreEl.textContent = `${sim.score.home} – ${sim.score.away}`;

    const halfLabel = sim.phase === 'fulltime' ? 'FT' : sim.half === 1 ? '1ST' : '2ND';
    clockEl.textContent = `${formatClock(sim.matchTime)} · ${halfLabel}`;

    if (sim.eventBanner.timer > 0 && sim.eventBanner.text) {
      bannerEl.textContent = sim.eventBanner.text;
      bannerEl.className = `event-banner visible ${sim.eventBanner.tone}`;
    } else {
      bannerEl.className = 'event-banner';
    }

    // Wind widget
    const w = sim.windState;
    const angleDeg = w.dirX >= 0 ? 0 : 180;
    windArrowSvg.style.transform = `rotate(${angleDeg}deg)`;
    const tierWord = w.level === 3 ? 'GUST 3' : w.level === 2 ? 'GALE 2' : w.level === 1 ? 'BREEZE 1' : 'CALM 0';
    windLabelEl.textContent = `WIND · ${tierWord}`;
    windKmhEl.textContent = `${w.kmh} km/h`;
    for (let i = 0; i < 3; i++) {
      wbars[i].className = 'wbar';
      if (i < w.level) {
        wbars[i].classList.add(w.level === 3 ? 'gust' : 'on');
      }
    }

    const active = sim.getActivePlayer();
    const anyPress = Boolean(inputPress) || sim.homePlayers.some((p) => p.pressRing);
    pressPillEl.className = anyPress && sim.phase === 'playing' ? 'press-pill visible' : 'press-pill';

    playerNameEl.textContent = `#${active.number} ${active.name.toUpperCase()}`;
    const pct = Math.max(0, Math.min(100, Math.round(active.stamina)));
    const isTired = pct <= TIRED_THRESHOLD;
    staminaTextEl.textContent = isTired ? `STAMINA ${pct}% · TIRED` : `STAMINA ${pct}%`;
    staminaTextEl.className = isTired ? 'stamina-label tired' : 'stamina-label';
    staminaFillEl.style.width = `${pct}%`;
    staminaFillEl.className = isTired ? 'stamina-fill tired' : 'stamina-fill';

    renderMinimap(sim);

    kickoffModal.classList.toggle('visible', sim.phase === 'kickoff');
    const isFulltime = sim.phase === 'fulltime';
    if (isFulltime) {
      renderFulltimeStats(sim);
    }
    fulltimeModal.classList.toggle('visible', isFulltime);
  }

  return { update };
}
