# MONSOON CUP — Verification Report

## 1. Build & Repository Summary
- **Repository**: `/home/hatch/workspace/makefun/monsoon-cup-01`
- **Anchor**: `makefun anchor 3c1d605dde58e0250c841db5d455a758c5a92c3a round 34642441`
- **Concept**: 7v7 3D Three.js storm soccer at **Tempest Bowl** — **MONSOON** (teal) vs **TYPHOON** (amber), featuring real aerodynamic pitch wind (`WITH THE WIND +1`, `AGAINST THE WIND +2`), subtle angled 3D rain streaks, fading wet-pitch splashes, glowing banana-bent ball trails, tapered sloped-roof 3D goals (`GOAL_HEIGHT = 4.0`), packed 7-tier supporter stands with wind-aligned flags, upper stadium fascia signage (`MONSOON CUP` / `TEMPEST BOWL`), visible corner floodlight towers with feathered falloff beams and elliptical pitch light pools, distant city skyline silhouettes, layered storm clouds, and an exact dead-center top HUD stack.

## 2. Dossier Determinism & Size Cap
- Run 1 (`MAKEFUN_OUTPUT_DIR=/tmp/out-monsoon-x1 node main.ts`):
  - Size: `1,092,221` bytes (cap `<= 1,572,864` bytes — **PASS**)
  - SHA256: `13d6eff4c6368077ba5f3c76582cf4de4c8b53c98e006393f8931da3a67c1bd6`
- Run 2 (`MAKEFUN_OUTPUT_DIR=/tmp/out-monsoon-x2 node main.ts`):
  - Size: `1,092,221` bytes
  - SHA256: `13d6eff4c6368077ba5f3c76582cf4de4c8b53c98e006393f8931da3a67c1bd6`
- **2x Byte-Identical Match**: **YES**

## 3. Vendor SHA256 Check
- `vendor/makefun-game.ts`: `dc67187521b24025ff952f8c231485a6eb92d6d71d29edd2a08154ffb4376129`
- Kit `starter/vendor/makefun-game.ts`: `dc67187521b24025ff952f8c231485a6eb92d6d71d29edd2a08154ffb4376129`
- **Match**: **YES**

## 4. Forbidden Patterns Check
- Command: `grep -rnE 'Math\.random|fetch\(|XMLHttpRequest' game/index.html game/src/`
- Result: **CLEAN (0 matches)**

## 5. Screenshots (1280x720 JPEG, <= 262,144 bytes) & Camera Framing
| File | Dimensions | Size (bytes) | Camera Pos / LookAt | Status |
|---|---|---|---|---|
| `screenshots/1-cover.jpg` | `1280x720` JPEG | `163,272` | `pos(0, 26.5, 55.0)` / `look(0, 1.4, -0.5)` | PASS |
| `screenshots/2-goal.jpg` | `1280x720` JPEG | `196,103` | `pos(14, 20, 36)` / `look(25, 1.8, -0.5)` | PASS |
| `screenshots/3-play.jpg` | `1280x720` JPEG | `166,622` | `pos(0, 28.5, 56.5)` / `look(0, 1.2, -1.0)` | PASS |
| `screenshots/4-fulltime.jpg` | `1280x720` JPEG | `180,746` | `pos(0, 33, 47.5)` / `look(0, 0, -2.0)` | PASS |

## 6. Centered HUD & Modal Clearance (1280px Viewport)
- **Centered Top HUD Stack (`.score-cluster`)**: `position: absolute; left: 50%; transform: translateX(-50%)` — measured DOM horizontal center `clusterCenterX = 640px`, `scoreboardCenterX = 640px` across all 4 shots; top-to-bottom order: `.scoreboard` → `.clock-pill` → 2-line `.rule-pill` (`WITH THE WIND +1` / `AGAINST THE WIND +2`) → `.event-banner`.
- **Goal Shot Clock (`2-goal.jpg`)**: `82:07 · 2ND`, score `4 – 2`, consistent with `D. Kael 82' (+2 AGAINST)`.
- **Full-Time Summary Modal (`4-fulltime.jpg`)**: DOM width `580px` (`45.31% <= 50%`), `fulltimeTopY = 181.5px` cleanly below `clusterBottomY = 124.3px` (`57.2px` clearance), semi-transparent dark glass (`rgba(7, 16, 28, 0.80)`), fresh Monsoon Cup stats (`53% vs 47%` possession, `16 vs 13` shots, `44/72 (61%) vs 39/68 (57%)` passes, `9 vs 6` Wind-Bent Crosses), `STAMINA 3% · TIRED` — **PASS**

## 7. Real Wind Physics & Unified Goal Geometry Proof
- Goal crossbar physics & visual parity: `GOAL_HEIGHT = 4.0` in `game/src/constants.js` and `visualH = GOAL_HEIGHT` (`4.0`) in `game/src/stadium.js`.
- Wind physics (`game/src/constants.js`, `game/src/wind.js`, `game/src/physics.js`): `WIND_ACCEL_X = 4.2` (`high_ax = 12.6 m/s²` at `strength = 3.0`, `ground_ax = 0.504 m/s²`); simulating an identical lofted kick (`vx = 0, vy = 12.0, vz = -16.0`) for `1.3s` gives `x_no_wind = 0` vs `x_with_wind = 5.6424`, proving a real lateral trajectory bend of **`delta_x = +5.6424` units**.
