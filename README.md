# Sun Rush

Browser-based jet-racing arcade game built with vanilla JavaScript and Canvas 2D. Race through a seeded 30 km course in 120 seconds, dodge obstacles, collect nitro/EMP/lifelines, and compete against SolarBot or other players in optional multiplayer rooms.

- **Solo mode:** Works with zero backend. Auto-detects when no server is available.
- **Multiplayer:** Optional Server-Sent Events (SSE) rooms for up to 8 racers.
- **Zero dependencies:** No framework, no build step, no npm packages required.

**Play / Demo:** https://sun-rush.vercel.app/

---

## Requirements

- Node.js 18+ (uses `node --test` and `AbortSignal.timeout`)
- Modern browser with Canvas 2D and EventSource

---

## Run locally

```bash
node server.js


## Controls (1.6.0)

- Steer: Left/Right or A/D, or tap screen halves.
- Jump: Space or Jump button. Needs a charge from a `?` box. 3.4s airborne, passes over every obstacle.
- Nitro: Shift or ArrowUp. EMP: E. Pause (solo): P.
- `?` box gives EMP or a Jump charge.
