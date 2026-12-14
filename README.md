# Sun Rush

Browser-based jet-racing arcade game built with vanilla JavaScript and Canvas 2D. Race through a seeded 30 km course in 120 seconds, dodge obstacles, collect nitro/EMP/lifelines, and compete against SolarBot or other players in optional multiplayer rooms.

- **Solo mode:** Works with zero backend. Auto-detects when no server is available.
- **Multiplayer:** Optional Server-Sent Events (SSE) rooms for up to 8 racers.
- **Zero dependencies:** No framework, no build step, no npm packages required.

**Play / Demo:** `https://<your-vercel-app>.vercel.app`

---

## Requirements

- Node.js 18+ (uses `node --test` and `AbortSignal.timeout`)
- Modern browser with Canvas 2D and EventSource

---

## Run locally

```bash
node server.js