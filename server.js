const http = require('http');
const fs = require('fs');
const path = require('path');
const { URL } = require('url');

const PORT = process.env.PORT || 3000;
const PUBLIC_DIR = path.join(__dirname, 'public');
const LEN = 30000;
const RACE_TIMEOUT_MS = 150000;
const HEARTBEAT_MS = 15000;
const ALLOWED_ORIGIN = process.env.ALLOWED_ORIGIN || '*';

const rooms = new Map();
let nextClientId = 1;

function makeCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 5; i++) code += chars[(Math.random() * chars.length) | 0];
  return rooms.has(code) ? makeCode() : code;
}

function normCode(raw) {
  const clean = String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
  return clean || makeCode();
}

function getOrCreateRoom(code) {
  if (!rooms.has(code)) {
    rooms.set(code, {
      code,
      busy: false,
      seed: ((Math.random() * 2147483646) | 0) + 1,
      players: new Map(),
      lastPosBroadcast: 0,
      startedAt: 0,
    });
  }
  return rooms.get(code);
}

function publicPlayers(room) {
  return [...room.players.values()].map(p => ({
    id: p.id,
    name: p.name,
    x: p.x,
    z: p.z,
    score: Math.floor(p.score || 0),
    time: p.time,
    racing: !!p.racing,
    eliminated: !!p.eliminated,
    isBot: !!p.isBot,
  }));
}

function sendEvent(res, payload) {
  try {
    if (!res || res.destroyed || res.writableEnded) return;
    res.write(`data: ${JSON.stringify(payload)}\n\n`);
  } catch (_) {}
}

function broadcast(room, payload) {
  for (const p of room.players.values()) {
    sendEvent(p.res, payload);
  }
  if (room.players.size === 0 && !room.busy) {
    rooms.delete(room.code);
  }
}

function broadcastState(room) {
  broadcast(room, {
    t: 'state',
    room: room.code,
    busy: room.busy,
    players: publicPlayers(room),
  });
}

function maybeFinishRoom(room) {
  if (!room.busy) return;
  const stillRacing = [...room.players.values()].some(p => p.racing && !p.eliminated && p.time == null);
  if (!stillRacing) {
    room.busy = false;
    room.startedAt = 0;
    broadcast(room, {
      t: 'finished',
      room: room.code,
      players: publicPlayers(room),
    });
    broadcastState(room);
    for (const [id, player] of room.players) {
      if (!player.connected) room.players.delete(id);
    }
    if (room.players.size === 0) rooms.delete(room.code);
  }
}

function sweepStalledRaces() {
  const now = Date.now();
  for (const room of rooms.values()) {
    if (!room.busy || !room.startedAt) continue;
    if (now - room.startedAt > RACE_TIMEOUT_MS) {
      for (const p of room.players.values()) {
        if (p.racing && p.time == null) {
          p.racing = false;
          p.eliminated = true;
          p.time = null;
        }
      }
      maybeFinishRoom(room);
    }
  }
}
setInterval(sweepStalledRaces, 10000).unref?.();

function contentType(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  return ({
    '.html': 'text/html; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.png': 'image/png',
    '.svg': 'image/svg+xml',
  })[ext] || 'application/octet-stream';
}

const server = http.createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', ALLOWED_ORIGIN);
  res.setHeader('Access-Control-Allow-Methods', 'GET, HEAD, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  if (req.method === 'HEAD' && url.pathname === '/events') {
    res.writeHead(200, { 'Cache-Control': 'no-store' });
    res.end();
    return;
  }

  if (req.method === 'GET' && url.pathname === '/events') {
    const code = normCode(url.searchParams.get('room'));
    const room = getOrCreateRoom(code);
    if (room.busy || room.players.size >= 8) {
      res.writeHead(409, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Room busy or full');
      return;
    }

    const id = nextClientId++;
    const name = (url.searchParams.get('name') || 'Racer').trim().slice(0, 12) || 'Racer';

    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      'Connection': 'keep-alive',
      'X-Accel-Buffering': 'no',
    });

    const player = {
      id, name, x: 0, z: 0, score: 0, time: null,
      racing: false, eliminated: false, isBot: false,
      finished: false, emp: 0, connected: true, res,
    };
    room.players.set(id, player);

    sendEvent(res, { t: 'hello', id, room: room.code });
    broadcastState(room);

    const hb = setInterval(() => {
      try { res.write(': ping\n\n'); } catch (_) { clearInterval(hb); }
    }, HEARTBEAT_MS);

    res.on('close', () => {
      clearInterval(hb);
      player.connected = false;
      player.res = null;
      if (room.busy) {
        if (player.racing && player.time == null) {
          player.racing = false;
          player.eliminated = true;
          player.finished = true;
        }
        maybeFinishRoom(room);
        if (room.busy) broadcastState(room);
      } else {
        room.players.delete(id);
        broadcastState(room);
        if (room.players.size === 0 && !room.busy) rooms.delete(room.code);
      }
    });
    return;
  }

  if (req.method === 'POST' && url.pathname === '/') {
    let body = '';
    req.on('data', chunk => {
      body += chunk;
      if (body.length > 65536) req.destroy();
    });
    req.on('end', () => {
      let data = {};
      try { data = JSON.parse(body || '{}'); } catch (_) {}

      const code = normCode(data.room);
      const room = rooms.get(code);
      const p = room && room.players.get(data.id);
      if (!room || !p) {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end('{}');
        return;
      }

      if (data.t === 'start' && !room.busy) {
        room.busy = true;
        room.seed = ((Math.random() * 2147483646) | 0) + 1;
        room.startedAt = Date.now();
        room.lastPosBroadcast = 0;
        for (const [playerId, pl] of room.players) {
          if (!pl.connected) { room.players.delete(playerId); continue; }
          pl.x = 0;
          pl.z = 0;
          pl.score = 0;
          pl.time = null;
          pl.racing = true;
          pl.eliminated = false;
          pl.finished = false;
          pl.emp = 0;
        }
        broadcast(room, {
          t: 'start',
          room: room.code,
          seed: room.seed,
          bot: data.bot !== false,
          t0: room.startedAt,
          players: publicPlayers(room),
        });
        broadcastState(room);
      } else if (data.t === 'pos') {
        if (p.finished) {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end('{"ok":true,"ignored":true}');
          return;
        }
        if (typeof data.x === 'number' && isFinite(data.x)) p.x = data.x;
        if (typeof data.z === 'number' && isFinite(data.z)) {
          p.z = Math.max(0, Math.min(LEN, data.z));
        }
        if (typeof data.score === 'number' && isFinite(data.score)) {
          p.score = Math.max(0, data.score);
        }
        if (typeof data.eliminated === 'boolean') p.eliminated = data.eliminated;
        if (typeof data.emp === 'number' && isFinite(data.emp)) {
          p.emp = Math.max(0, Math.min(5, Math.floor(data.emp)));
        }
        const nowMs = Date.now();
        if (nowMs - room.lastPosBroadcast >= 90) {
          room.lastPosBroadcast = nowMs;
          broadcastState(room);
        }
      } else if (data.t === 'emp') {
        if (p.emp > 0) {
          p.emp -= 1;
          for (const pl of room.players.values()) {
            if (pl.id !== p.id && pl.racing && !pl.eliminated && pl.time == null) {
              sendEvent(pl.res, { t: 'emp', by: p.name });
            }
          }
        }
      } else if (data.t === 'done') {
        p.finished = true;
        p.racing = false;
        p.eliminated = !!data.eliminated;
        p.time = typeof data.time === 'number' && isFinite(data.time) ? data.time : null;
        if (typeof data.z === 'number' && isFinite(data.z)) {
          p.z = Math.max(p.z, Math.min(LEN, data.z));
        }
        if (typeof data.score === 'number' && isFinite(data.score)) {
          p.score = Math.max(p.score, Math.floor(data.score));
        }
        maybeFinishRoom(room);
        broadcastState(room);
      }

      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end('{"ok":true}');
    });
    return;
  }

  let reqPath = url.pathname === '/' ? '/index.html' : url.pathname;
  reqPath = path.normalize(reqPath).replace(/^(\.\.([/\\]))+/, '');
  const filePath = path.join(PUBLIC_DIR, reqPath);

  if (filePath.startsWith(PUBLIC_DIR) && fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
    res.writeHead(200, { 'Content-Type': contentType(filePath) });
    fs.createReadStream(filePath).pipe(res);
  } else {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not found');
  }
});

if (require.main === module) {
  server.listen(PORT, () => {
    console.log(`Sun Rush server running on http://localhost:${PORT}`);
  });
}

module.exports = { server, rooms, makeCode, normCode, getOrCreateRoom, publicPlayers };