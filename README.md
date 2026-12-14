# Sun Rush

Sun Rush is a browser-based jet-racing arcade game built with vanilla JavaScript and Canvas 2D. Race through a seeded course, dodge obstacles, collect boosts and lifelines, and compete against SolarBot or other players in optional multiplayer rooms. Single-player mode works without a backend, so the static game can be hosted independently.

## Run locally

```bash
node server.js
```

Open http://localhost:3000.

## Before Vercel deploy

Set `DEFAULT_BACKEND` at the top of the script in `public/index.html`:

```bash
sed -i.bak 's#https://<YOUR-RENDER-SERVICE>.onrender.com#https://YOURNAME.onrender.com#' public/index.html && rm public/index.html.bak
```

Unfilled means solo only on the public URL (localhost/LAN still use `node server.js`). Social cards: change `/og.png` in both image tags to the full `https://` URL.

## Controls

- Keyboard: A / Left Arrow and D / Right Arrow to steer; Space / Shift / Up Arrow for nitro; E for EMP; P to pause (solo only).
- Touch: tap or hold the left/right sides of the screen to steer; use the on-screen Nitro and EMP controls.

## Modes and debugging

- Single-player automatically activates when the `/events` backend endpoint is unavailable. No backend is required.
- Optional external multiplayer backend: add `?backend=https://your-server.example` to the game URL. Configure that server's `ALLOWED_ORIGIN` to the static site's origin (or `*` for public casual play).
- Add `?debug=1` to show collision hitboxes.

## Pause and watch

- Solo: Pause/Resume stops the sim and race clock. Multiplayer: pause disabled.
- Watch: after your run, press Watch to follow an active racer (press name to cycle). Reuses existing state broadcasts; no extra server load. No replay or streaming. Pickups shown while watching are approximate.
- Race Again waits until the room finishes; click again if asked.

## Known limitations

- Render Free: server sleeps after 15 min idle; first load with `?backend=` can take about 30s. Sleep or restart drops rooms.
- Client and server clock difference can shift the multiplayer countdown.

- Multiplayer rooms are stored in memory and are cleared when the server restarts.
- Scores and positions are client-trusted; there is no anti-cheat.
- Mid-race reconnect is not supported. A disconnected racer is eliminated.
- Multiplayer uses Server-Sent Events and is intended for casual rooms, not large-scale concurrency.

## License

MIT
