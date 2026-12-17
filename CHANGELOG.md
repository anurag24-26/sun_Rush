# Changelog

## 1.6.0 - 2026-12-17

- Track: 3-lane road (lanes -2.4, 0, 2.4), kerbs, guardrails, banded surface. Bounds stay +-MAX_TRACK_X.
- Hurdles: new `hurdle` kind (low, jumpable), striped walls and movers. Drawn width comes from `drawHalfWidth`, equal to FOOT (hurdle 0.22, block 0.19).
- `?` mystery box: 4-8 per run, seeded. Grants EMP or JUMP (fixed per box by its seed phase).
- Jump: Space or on-screen Jump button, 1 charge per `?` (max 3), 3.4s airtime, skips all obstacle collisions, boundary clamp kept. Shift/ArrowUp = Nitro. HUD shows charges and air time.
- Solo: waves at 10 km and 20 km (faster SolarBot), bot speed bursts and EMP (dodged by jumping), rising obstacle density, +120 for air clears, +40 near misses.
- Smoothness: dt cap 0.05, accumulator clamp, pooled draw list, cached gradients and HUD text, minimap at 10Hz and only on change.

## 1.5.1 - 2026-12-14

- Added `DEFAULT_BACKEND`; plain public URL can use multiplayer. Localhost/LAN use same origin.
- Solo Race Again restarts at once; never enters pending state.
- Added Open Graph and Twitter tags plus `public/og.png` (1200x630).
- `empBusy` also reset in `endRun()`.

## 1.5.0 - 2026-12-14

- A1: mill collision back to 0.14 (tower only).
- Fixed Race Again dummy movement while room busy; idle lobby background.
- Added solo Pause/Resume and Watch mode (existing SSE state, client smoothing).
- B1: added SSE disconnect integration test. B3: EMP waits for POST result, restores on failure.
- Position posts about 11Hz. Longer backend wake timeout.
- Em dashes: none. Tests pass, including solo auto-detect.

## 2026-12-14

- `server.js`: corrected SSE disconnect detection, retain and eliminate active disconnected racers, broadcast updated room state, and finish rooms when appropriate; added HEAD/OPTIONS and CORS support for backend detection and external hosting.
- `public/index.html`: added backend auto-detection and backend-free solo play; synchronized EMP pickup inventory before firing; clear steering on window blur; reset simulation delta on visibility changes; corrected mill collision footprint from renderer geometry.
- `tests/game-logic.test.js`: corrected crossed-Z fixture positions, exposed keyboard state through the test export, and fixed cross-realm array comparison; updated scenery tests to reflect decorative-only scenery.
- `README.md`: documented local run, controls, solo mode, debugging, limitations, and optional external backend.
- `LICENSE`: added MIT License, 2026, Sun Rush contributors.
- `.gitignore`: added requested generated/local exclusions.
- `vercel.json`: configured static deployment from `public/`.
- `package.json`: unchanged; its existing `start` script already runs `node server.js`.
- Favicon: added an inline SVG data-URI icon in `public/index.html`.
- Tests: PASS, 10/10 (`npm test`); server and inline JavaScript syntax checks pass; HEAD/OPTIONS/static HTTP smoke tests pass; SSE disconnect integration check confirms retained eliminated roster entry.
- Em dash count: 4 before cleanup / 0 after cleanup.
