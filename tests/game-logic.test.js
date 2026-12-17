const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname, '..', 'public', 'index.html'), 'utf8');
const scriptMatch = html.match(/<script>([\s\S]*?)<\/script>/);
assert.ok(scriptMatch, 'Expected inline <script> in public/index.html');

const sandbox = {
  module: { exports: {} },
  exports: {},
  console,
  Math,
  Number,
  String,
  Boolean,
  Map,
  Set,
  Array,
  Object,
  JSON,
  setTimeout,
  clearTimeout,
};
vm.runInNewContext(scriptMatch[1], sandbox);
const game = sandbox.module.exports;

test('starts with minimum 2 lifelines and collects extra lifeline key', () => {
  game.setState({
    mode: 'race',
    players: [],
    bot: null,
    me: { x: 0, z: 1000, v: 400, nitro: 50, emp: 0, slow: 0, invuln: 0, lives: game.START_LIVES, eliminated: false, score: 0, clean: 0 },
    items: [
      { z: 1002, x: 0, k: 'life', p: 0, scale: 1, used: false },
    ],
    scenery: [],
  });
  assert.equal(game.START_LIVES, 2);
  game.update(game.STEP, 1000);
  const st = game.getState();
  assert.equal(st.me.lives, 3, 'Collecting extra lifeline key should increase lives from 2 to 3');
  assert.equal(st.items[0].used, true);
});

test('mountain scenery remains decorative and does not collide', () => {
  game.setState({
    mode: 'race',
    players: [],
    bot: null,
    me: { x: 1.5, z: 2000, v: 620, nitro: 50, emp: 0, slow: 0, invuln: 0, lives: 2, eliminated: false, score: 0, clean: 0 },
    items: [],
    scenery: [
      { z: 2002, x: 1.5, k: 'mountain', sc: 1.0, used: true },
    ],
  });
  game.update(game.STEP, 2000);
  const st = game.getState();
  assert.ok(st.me.v > 155, 'Decorative mountain scenery must not slow the craft');
  assert.equal(st.me.lives, 2);
  assert.equal(st.me.eliminated, false);
});

test('tree scenery remains decorative and does not collide', () => {
  game.setState({
    mode: 'race',
    players: [],
    bot: null,
    me: { x: -1.2, z: 2500, v: 420, nitro: 50, emp: 0, slow: 0, invuln: 0, lives: 2, eliminated: false, score: 0, clean: 0 },
    items: [],
    scenery: [
      { z: 2502, x: -1.2, k: 'tree', sc: 1.0, used: true },
    ],
  });
  game.update(game.STEP, 2500);
  const st = game.getState();
  assert.ok(st.me.v > 155, 'Decorative tree scenery must not slow the craft');
  assert.equal(st.me.lives, 2);
  assert.equal(st.me.eliminated, false);
});

test('jet cannot move outside track left or right boundaries', () => {
  game.setState({
    mode: 'race',
    players: [],
    bot: null,
    me: { x: game.MAX_TRACK_X, z: 1000, v: 400, nitro: 50, emp: 0, slow: 0, invuln: 0, lives: 2, eliminated: false, score: 0, clean: 0 },
    items: [],
    scenery: [],
  });
  game.keys.ArrowRight = true;
  game.update(0.5, 1000);
  assert.ok(game.getState().me.x <= game.MAX_TRACK_X + 1e-6);

  game.setState({
    mode: 'race',
    players: [],
    bot: null,
    me: { x: -game.MAX_TRACK_X, z: 1000, v: 400, nitro: 50, emp: 0, slow: 0, invuln: 0, lives: 2, eliminated: false, score: 0, clean: 0 },
    items: [],
    scenery: [],
  });
  game.keys.ArrowRight = false;
  game.keys.ArrowLeft = true;
  game.update(0.5, 1000);
  assert.ok(game.getState().me.x >= -game.MAX_TRACK_X - 1e-6);
  game.keys.ArrowLeft = false;
});

test('crashing into non-tree/mountain obstacle deducts lifeline and eliminates at 0', () => {
  game.setState({
    mode: 'race',
    players: [],
    bot: null,
    me: { x: 0, z: 3000, v: 400, nitro: 50, emp: 0, slow: 0, invuln: 0, lives: 1, eliminated: false, score: 250, clean: 0 },
    items: [
      { z: 3002, x: 0, k: 'block', p: 0, scale: 1, used: false },
    ],
    scenery: [],
  });
  game.update(game.STEP, 3000);
  const st = game.getState();
  assert.equal(st.me.lives, 0);
  assert.equal(st.me.eliminated, true);
  assert.equal(st.mode, 'lobby');
});

test('mill collision includes the tower only', () => {
  assert.equal(game.FOOT.mill, 0.14);
  assert.equal(game.JET_HALF, 0.18);
  assert.equal(game.BRUSH_BAND, 0.08);
  assert.equal(game.lateralHit('mill', 0.30, 1), 'crash');
  assert.equal(game.lateralHit('mill', 0.36, 1), 'brush');
  assert.equal(game.lateralHit('mill', 0.42, 1), 'clean');
});

test('bot advances along course during race', () => {
  game.setState({
    mode: 'race',
    players: [],
    bot: { id: -99, name: 'SolarBot', x: 0, z: 0, v: 400, score: 0, racing: true, eliminated: false, time: null, isBot: true, phase: 0 },
    me: { x: 0, z: 0, v: 400, nitro: 50, emp: 0, slow: 0, invuln: 0, lives: 2, eliminated: false, score: 0, clean: 0 },
    items: [],
    scenery: [],
  });
  game.update(0.5, 500);
  const st = game.getState();
  assert.ok(st.bot.z > 150, 'Bot should advance forward along the course');
});

test('generated scenery and obstacles remain constant for a given seed', () => {
  game.build(42);
  const first = JSON.stringify(game.getState().scenery);
  game.build(42);
  const second = JSON.stringify(game.getState().scenery);
  assert.equal(first, second, 'Mountain and scenery world positions must stay constant once built');
});

test('generated course keeps passable gaps between obstacles and spawns lifeline keys', () => {
  for (let seed = 1; seed <= 10; seed++) {
    game.build(seed);
    const { items } = game.getState();
    assert.ok(items.some(o => o.k === 'life'), `Seed ${seed} should contain extra lifeline keys`);
    for (let i = 0; i < items.length; i++) {
      for (let j = i + 1; j < items.length; j++) {
        const a = items[i], b = items[j];
        if (Math.abs(a.z - b.z) < 120) {
          assert.ok(
            Math.abs(a.x - b.x) >= game.MIN_X_GAP * 0.85,
            `Seed ${seed} placed obstacles too close: x1=${a.x.toFixed(2)}, x2=${b.x.toFixed(2)} at z=${a.z.toFixed(0)}`
          );
        }
      }
    }
  }
});

test('scorecard ranks finishers first, then non-eliminated by score, then eliminated last', () => {
  const ranked = game.rankPlayers([
    { id: 1, name: 'ElimUser', z: 18000, score: 9999, time: null, eliminated: true },
    { id: 2, name: 'Winner', z: game.LEN, score: 4000, time: 55.2, eliminated: false },
    { id: 3, name: 'RunnerUp', z: game.LEN, score: 5000, time: 62.0, eliminated: false },
    { id: 4, name: 'MidPack', z: 12000, score: 1500, time: null, eliminated: false },
  ]);
  assert.deepEqual(Array.from(ranked, p => p.name), ['Winner', 'RunnerUp', 'MidPack', 'ElimUser']);
});

const base = (o = {}) => ({ x: 0, z: 1000, v: 400, nitro: 50, emp: 0, slow: 0, invuln: 0, lives: 2, eliminated: false, score: 0, clean: 0, jump: 0, jumps: 0, ...o });
const setup = (me, items, bot = null) => game.setState({ mode: 'race', players: [], bot, me, items, scenery: [] });

test('hurdle collision footprint matches rendered width', () => {
  assert.ok(game.FOOT.hurdle >= 0.19 && game.FOOT.hurdle <= 0.24);
  assert.ok(game.FOOT.block >= 0.19 && game.FOOT.block <= 0.24);
  const W = 1280, s = 0.7, f = 1;
  const half = game.drawHalfWidth('hurdle', 1, W, s, f);
  assert.ok(Math.abs(half / (W * 0.36 * s * f) - game.FOOT.hurdle) < 1e-9);
  const edge = game.FOOT.hurdle + game.JET_HALF;
  assert.equal(game.lateralHit('hurdle', edge - 0.01, 1), 'crash');
  assert.equal(game.lateralHit('hurdle', edge + 0.03, 1), 'brush');
  assert.equal(game.lateralHit('hurdle', edge + 0.2, 1), 'clean');
});

test('grounded hurdle crashes, airborne jump clears hurdles for the full window', () => {
  const hs = [0, 1, 2, 3].map(i => ({ z: 1050 + i * 300, x: 0, k: 'hurdle', p: 0, scale: 1, used: false }));
  setup(base({ lives: 2 }), hs.map(h => ({ ...h })));
  game.update(game.STEP, 1000);
  setup(base({ z: 1049.9 }), hs.map(h => ({ ...h })));
  game.update(game.STEP, 1000);
  assert.equal(game.getState().me.lives, 1, 'grounded hurdle must crash');

  setup(base({ jumps: 1 }), hs.map(h => ({ ...h })));
  assert.equal(game.fireJump(), true);
  assert.equal(game.getState().me.jump, game.JUMP_TIME);
  assert.ok(game.JUMP_TIME >= 3 && game.JUMP_TIME <= 4);
  for (let i = 0; i < Math.floor(3.3 / game.STEP); i++) game.update(game.STEP, 1000);
  const st = game.getState();
  assert.equal(st.me.lives, 2, 'airborne must clear hurdles');
  assert.ok(st.me.jump > 0);
  assert.ok(st.me.score > 0);
});

test('mystery pickup grants EMP or JUMP deterministically', () => {
  setup(base(), [{ z: 1002, x: 0, k: 'mystery', p: 0, scale: 1, used: false }]);
  assert.equal(game.mysteryKind({ p: 0 }), 'emp');
  game.update(game.STEP, 1000);
  assert.equal(game.getState().me.emp, 1);
  setup(base(), [{ z: 1002, x: 0, k: 'mystery', p: 1, scale: 1, used: false }]);
  assert.equal(game.mysteryKind({ p: 1 }), 'jump');
  game.update(game.STEP, 1000);
  assert.equal(game.getState().me.jumps, 1);
  const kinds = new Set();
  for (let seed = 1; seed <= 10; seed++) {
    game.build(seed);
    const q = game.getState().items.filter(o => o.k === 'mystery');
    assert.ok(q.length >= 4 && q.length <= 8, `seed ${seed} has ${q.length} mystery boxes`);
    q.forEach(o => { kinds.add(game.mysteryKind(o)); assert.ok(game.LANES.includes(o.x)); });
    game.build(seed);
    assert.equal(game.getState().items.filter(o => o.k === 'mystery').length, q.length);
  }
  assert.equal(kinds.size, 2);
});

test('solo EMP slows SolarBot', () => {
  const bot = { id: -99, name: 'SolarBot', x: 0, z: 0, v: 400, score: 0, racing: true, eliminated: false, time: null, isBot: true, phase: 0, slow: 0 };
  setup(base({ emp: 1 }), [], bot);
  game.setSolo(true);
  game.fireEmp();
  assert.ok(game.getState().bot.slow > 0);
  game.setSolo(false);
});

test('track boundaries clamp x while airborne', () => {
  setup(base({ x: game.MAX_TRACK_X, jump: 2 }), []);
  game.keys.ArrowRight = true;
  game.update(0.5, 1000);
  assert.ok(game.getState().me.x <= game.MAX_TRACK_X + 1e-6);
  game.keys.ArrowRight = false;
  assert.deepEqual(Array.from(game.LANES), [-2.4, 0, 2.4]);
});
