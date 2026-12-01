// NOVA HARVEST — deterministic screenshot staging. `?shot=start`,
// `?shot=play` or `?shot=end` (with `&seed=N`) builds a fixed scene
// from the game's own update code and renders one frame, so the
// screenshots are real renders of the game, not mock-ups. The play
// scene is autopiloted for a few seconds: the skiff chases shards and
// fires at the nearest comet, so the frame shows genuine mid-game
// action — comets, shards, particles, a Maw and a live combo.

import { ARENA, SHIP } from './config.js';
import { makeRng } from './random.js';
import { makeShip, makeComet, makeShard, makeMaw, makePowerup, makeParticle } from './entities.js';
import { WaveDirector } from './waves.js';

export function stageShot(game, kind, seed) {
  const rng = makeRng(seed);
  game.rng = rng;
  game.state = kind === 'end' ? 'over' : kind === 'start' ? 'title' : 'playing';
  game.ship = makeShip(ARENA.width / 2, ARENA.height / 2 + 60);
  game.bullets = [];
  game.comets = [];
  game.shards = [];
  game.particles = [];
  game.popups = [];
  game.powerups = [];
  game.maws = [];
  game.director = new WaveDirector(rng);

  if (kind === 'start') {
    game.score = 0;
    game.wave = 1;
    game.combo = 0;
    game.comboTimer = 0;
    game.overdrive = 0;
    game.overdriveTimer = 0;
    // A posed field behind the title: comets drifting, shards glinting.
    for (let i = 0; i < 7; i++) {
      const c = makeComet(rng, rng.pick(['rock', 'splitter', 'hunter']), rng.range(80, ARENA.width - 80), rng.range(120, ARENA.height - 120), 1);
      game.comets.push(c);
    }
    for (let i = 0; i < 10; i++) {
      game.shards.push(makeShard(rng, rng.range(120, ARENA.width - 120), rng.range(140, ARENA.height - 140), 10));
    }
    game.ship.angle = -Math.PI / 2.4;
    return;
  }

  if (kind === 'end') {
    game.score = 24860;
    game.wave = 7;
    game.bestChain = 31;
    game.kills = 96;
    game.best = 24860;
    game.combo = 0;
    game.comboTimer = 0;
    game.overdrive = 0;
    game.overdriveTimer = 0;
    game.ship.alive = false;
    game.ship.hulls = 0;
    for (let i = 0; i < 5; i++) {
      game.comets.push(makeComet(rng, rng.pick(['rock', 'splitter']), rng.range(100, ARENA.width - 100), rng.range(120, 560), 1));
    }
    for (let i = 0; i < 24; i++) {
      game.particles.push(makeParticle(rng, ARENA.width / 2, ARENA.height / 2 + 40, rng.pick(['#5ef2ff', '#ffd94d', '#ff5c7a']), 260, rng.range(0.4, 1.2), rng.range(2, 5)));
    }
    return;
  }

  // Play: wave 4, a hot combo, overdrive live, a Maw on the field.
  game.score = 12450;
  game.wave = 4;
  game.combo = 18;
  game.comboTimer = 1.9;
  game.overdrive = 12;
  game.overdriveTimer = 5.4;
  game.bestChain = 24;
  game.kills = 41;
  game.best = 24860;
  game.director.startWave(4);
  game.director.queue = [];
  game.maws.push(makeMaw(rng, 980, 180));
  for (let i = 0; i < 9; i++) {
    const kinds = ['rock', 'rock', 'splitter', 'hunter', 'gold', 'mini'];
    const c = makeComet(rng, kinds[i % kinds.length], rng.range(90, ARENA.width - 90), rng.range(110, ARENA.height - 130), 1.2);
    game.comets.push(c);
  }
  for (let i = 0; i < 14; i++) {
    const nearMaw = i < 4;
    game.shards.push(makeShard(
      rng,
      nearMaw ? rng.range(880, 1080) : rng.range(120, ARENA.width - 120),
      nearMaw ? rng.range(140, 320) : rng.range(140, ARENA.height - 140),
      10,
    ));
  }
  game.powerups.push(makePowerup(rng, 320, 480));
  game.powerups[0].powerKind = 'spread';
  game.ship.spreadTimer = 8;

  // Autopilot the skiff for ~2.5 s of fixed steps: chase the nearest
  // shard, fire at the nearest comet. The frame then shows real play.
  const autopilot = {
    keys: new Set(),
    moveVector() {
      const target = game.shards[0];
      if (!target) return { x: 0, y: 0 };
      const dx = target.x - game.ship.x;
      const dy = target.y - game.ship.y;
      const len = Math.hypot(dx, dy) || 1;
      return { x: dx / len, y: dy / len };
    },
    firing: () => true,
    dashing: () => false,
    consume: () => false,
    mouseX: 0, mouseY: 0,
  };
  const dt = 1 / 60;
  for (let step = 0; step < 150; step++) {
    // Aim at the nearest comet each step.
    let nearest = null;
    let nearestD = Infinity;
    for (const c of game.comets) {
      const d = Math.hypot(c.x - game.ship.x, c.y - game.ship.y);
      if (d < nearestD) { nearestD = d; nearest = c; }
    }
    if (nearest) { autopilot.mouseX = nearest.x; autopilot.mouseY = nearest.y; }
    game.stepPlaying(autopilot, dt, true);
    if (!game.ship.alive) break;
  }
  // Top the scene back up so the still reads as a busy wave.
  while (game.comets.length < 8) {
    game.comets.push(makeComet(rng, rng.pick(['rock', 'splitter', 'hunter']), rng.range(90, ARENA.width - 90), rng.range(110, 500), 1.2));
  }
  while (game.shards.length < 10) {
    game.shards.push(makeShard(rng, rng.range(140, ARENA.width - 140), rng.range(140, ARENA.height - 140), 10));
  }
  game.ship.x = ARENA.width / 2 - 40;
  game.ship.y = ARENA.height / 2 + 40;
  game.ship.angle = -Math.PI / 3;
  game.ship.vx = 120;
  game.ship.vy = -60;
  game.popups.push({ x: game.ship.x + 60, y: game.ship.y - 50, text: '+120', color: '#7dffb0', life: 0.7, maxLife: 0.9, big: false });
  game.popups.push({ x: game.ship.x + 120, y: game.ship.y - 90, text: 'RISK x3!', color: '#ffb347', life: 0.8, maxLife: 0.9, big: true });
}
