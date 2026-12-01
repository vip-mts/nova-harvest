// NOVA HARVEST — the wave director. A wave is a queue of comets
// spawned at the arena edges over time; the wave clears when the queue
// is empty and no comet is left alive. The director also picks the
// comet mix for the wave and opens Maws on the schedule in config.

import { ARENA, wavePlan } from './config.js';
import { makeComet, makeMaw } from './entities.js';

export class WaveDirector {
  constructor(rng) {
    this.rng = rng;
    this.wave = 0;
    this.plan = null;
    this.queue = [];
    this.spawnTimer = 0;
    this.betweenWaves = 0;
    this.mawsToOpen = 0;
  }

  startWave(n) {
    this.wave = n;
    this.plan = wavePlan(n);
    this.queue = [];
    for (let i = 0; i < this.plan.comets; i++) {
      const roll = this.rng.next();
      let kind = 'rock';
      if (roll < this.plan.goldChance) kind = 'gold';
      else if (roll < this.plan.goldChance + this.plan.hunterShare) kind = 'hunter';
      else if (roll < this.plan.goldChance + this.plan.hunterShare + this.plan.splitterShare) kind = 'splitter';
      this.queue.push(kind);
    }
    // Shuffle so the wave never opens with the same kind twice in a row.
    for (let i = this.queue.length - 1; i > 0; i--) {
      const j = Math.floor(this.rng.next() * (i + 1));
      [this.queue[i], this.queue[j]] = [this.queue[j], this.queue[i]];
    }
    this.spawnTimer = 0.4;
    this.mawsToOpen = this.plan.maws;
    this.betweenWaves = 0;
  }

  // Where a comet enters: a random edge point, just outside the view.
  edgePoint() {
    const side = this.rng.int(0, 3);
    const m = 30;
    if (side === 0) return { x: this.rng.range(0, ARENA.width), y: -m };
    if (side === 1) return { x: ARENA.width + m, y: this.rng.range(0, ARENA.height) };
    if (side === 2) return { x: this.rng.range(0, ARENA.width), y: ARENA.height + m };
    return { x: -m, y: this.rng.range(0, ARENA.height) };
  }

  update(dt, comets, maws) {
    if (this.betweenWaves > 0) {
      this.betweenWaves -= dt;
      if (this.betweenWaves <= 0) this.startWave(this.wave + 1);
      return;
    }
    if (this.mawsToOpen > 0) {
      this.mawsToOpen--;
      maws.push(makeMaw(this.rng, this.rng.range(200, ARENA.width - 200), this.rng.range(160, ARENA.height - 160)));
    }
    if (this.queue.length > 0) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        const kind = this.queue.shift();
        const p = this.edgePoint();
        const comet = makeComet(this.rng, kind, p.x, p.y, this.plan.speedScale);
        // Aim the drift roughly at the arena, never straight out.
        const cx = ARENA.width / 2 + this.rng.range(-200, 200);
        const cy = ARENA.height / 2 + this.rng.range(-140, 140);
        const angle = Math.atan2(cy - p.y, cx - p.x) + this.rng.range(-0.5, 0.5);
        const speed = Math.hypot(comet.vx, comet.vy);
        comet.vx = Math.cos(angle) * speed;
        comet.vy = Math.sin(angle) * speed;
        comets.push(comet);
        this.spawnTimer = this.plan.spawnInterval * this.rng.range(0.7, 1.3);
      }
    }
  }

  waveCleared(comets) {
    return this.queue.length === 0 && comets.length === 0 && this.betweenWaves <= 0;
  }

  beginIntermission(seconds) {
    this.betweenWaves = seconds;
  }
}
