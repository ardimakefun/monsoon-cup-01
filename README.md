# MONSOON CUP

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/ardimakefun/monsoon-cup-01/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/ardimakefun/monsoon-cup-01/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

7v7 3D storm soccer set inside **Tempest Bowl** (Three.js, zero build step, offline static files): **MONSOON** (teal) vs **TYPHOON** (amber) under heavy monsoon rain, wet reflective turf, and stadium floodlights.

## Core Mechanic — Storm Wind
- **Real Aerodynamic Wind**: A seeded storm schedule drives wind along the pitch (`+X` in the 1st half, reversing `-X` in the 2nd half) at strengths `0–3` with gusts. Lofted passes and rising shots catch strong wind acceleration proportional to altitude and bend visibly in the air, while ground passes stay crisp along the wet pitch.
- **Risk/Reward Scoring**:
  - **WITH THE WIND**: **+1** point
  - **AGAINST THE WIND**: **+2** points
- **Visual Storm Feedback**: Angled 3D rain streaks follow the wind vector, splashes ripple across the wet pitch, and a glowing tapered ball trail highlights every wind-bent trajectory.

## Run Locally
```bash
node serve.ts
# Open http://127.0.0.1:8080 in a desktop browser
```

## Controls
- `WASD` / Arrow keys: Move player
- Mouse cursor on pitch: Aim pass / cross / shot
- `LMB`: Ground pass
- `RMB` or `C`: Lofted pass / cross (high arc catches the wind)
- `Space`: Shoot / Volley / Header
- `Shift`: Sprint (uses stamina)
- `E`: Press / Tackle
- `Q`: Switch active player
- `P`: Pause · `Enter`: Kick off / Rematch
