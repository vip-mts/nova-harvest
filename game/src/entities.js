// NOVA HARVEST — entities: the skiff, its lance fire, comets,
// shards, power-ups, the Maw and the particle / popup effects.
// Each factory builds a plain object; each `update*` moves one kind
// for a fixed step and reports what happened through events the game
// loop turns into score, sound and particles.

import { ARENA, SHIP, COMET_KINDS, SHARD, MAW, POWERUPS, FX } from './config.js';
import { clamp, distance, angleDelta, jaggedOutline } from './random.js';

export function makeShip(x, y) {
  return {
    kind: 'ship',
    x, y,
    vx: 0, vy: 0,
    angle: -Math.PI / 2,
    radius: SHIP.radius,
    hulls: SHIP.hulls,
    invulnerable: 0,
    fireTimer: 0,
    dashTimer: 0,
    dashCooldown: 0,
    dashX: 0, dashY: 0,
    shield: false,
    spreadTimer: 0,
    magnetTimer: 0,
    thrusting: false,
    alive: true,
  };
}

export function makeBullet(x, y, angle, speed) {
  return {
    kind: 'bullet',
    x, y,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    radius: SHIP.bulletRadius,
    life: 1.1,
    dead: false,
  };
}

export function makeComet(rng, kindName, x, y, speedScale) {
  const kind = COMET_KINDS[kindName];
  const angle = rng.range(0, Math.PI * 2);
  const speed = kind.speed * speedScale * rng.range(0.8, 1.25);
  return {
    kind: 'comet',
    cometKind: kindName,
    x, y,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    radius: kind.radius,
    hp: kind.hp,
    maxHp: kind.hp,
    spin: rng.range(-1.6, 1.6),
    rotation: rng.range(0, Math.PI * 2),
    outline: jaggedOutline(rng, kindName === 'mini' ? 7 : 9, kind.radius, 0.28),
    flash: 0,
    dead: false,
  };
}

export function makeShard(rng, x, y, value) {
  const angle = rng.range(0, Math.PI * 2);
  const speed = rng.range(40, 150);
  return {
    kind: 'shard',
    x, y,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    radius: SHARD.radius,
    value,
    life: SHARD.lifetime,
    spin: rng.range(-3, 3),
    rotation: rng.range(0, Math.PI * 2),
    dead: false,
  };
}

export function makePowerup(rng, x, y) {
  const kinds = Object.keys(POWERUPS).filter((k) => k !== 'dropChance');
  const weighted = [];
  for (const k of kinds) {
    for (let i = 0; i < POWERUPS[k].dropWeight; i++) weighted.push(k);
  }
  return {
    kind: 'powerup',
    powerKind: rng.pick(weighted),
    x, y,
    vx: rng.range(-20, 20),
    vy: rng.range(-20, 20),
    radius: 16,
    life: 10,
    pulse: rng.range(0, Math.PI * 2),
    dead: false,
  };
}

export function makeMaw(rng, x, y) {
  return {
    kind: 'maw',
    x, y,
    vx: rng.range(-1, 1) * MAW.driftSpeed,
    vy: rng.range(-1, 1) * MAW.driftSpeed,
    radius: MAW.radius,
    rotation: 0,
    dead: false,
  };
}

export function makeParticle(rng, x, y, color, speed, life, size) {
  const angle = rng.range(0, Math.PI * 2);
  const v = rng.range(speed * 0.3, speed);
  return {
    x, y,
    vx: Math.cos(angle) * v,
    vy: Math.sin(angle) * v,
    color,
    life,
    maxLife: life,
    size: size ?? rng.range(1.5, 3.5),
  };
}

export function burst(particles, rng, x, y, color, count, speed) {
  for (let i = 0; i < count; i++) {
    if (particles.length >= FX.maxParticles) return;
    particles.push(makeParticle(rng, x, y, color, speed, rng.range(0.35, 0.8), rng.range(1.5, 4)));
  }
}

export function makePopup(x, y, text, color, big) {
  return { x, y, text, color, life: FX.popupLifetime, maxLife: FX.popupLifetime, big: !!big };
}

// ---- updates ---------------------------------------------------------

// The ship: thrust toward the keys, aim at the mouse, fire the lance.
// Returns 'dash' when a dash starts, so the loop can play its sound.
export function updateShip(ship, input, dt, timeScale, fire) {
  const move = input.moveVector();
  ship.thrusting = move.x !== 0 || move.y !== 0;
  if (ship.dashTimer > 0) {
    ship.dashTimer -= dt;
    ship.vx = ship.dashX * SHIP.dashSpeed;
    ship.vy = ship.dashY * SHIP.dashSpeed;
  } else {
    ship.vx += move.x * SHIP.thrust * dt;
    ship.vy += move.y * SHIP.thrust * dt;
    const drag = Math.pow(SHIP.drag, dt * 60);
    ship.vx *= drag;
    ship.vy *= drag;
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > SHIP.maxSpeed) {
      ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
      ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
    }
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  // Soft arena walls: the skiff bounces, it never leaves the field.
  if (ship.x < ship.radius) { ship.x = ship.radius; ship.vx = Math.abs(ship.vx) * 0.6; }
  if (ship.x > ARENA.width - ship.radius) { ship.x = ARENA.width - ship.radius; ship.vx = -Math.abs(ship.vx) * 0.6; }
  if (ship.y < ship.radius) { ship.y = ship.radius; ship.vy = Math.abs(ship.vy) * 0.6; }
  if (ship.y > ARENA.height - ship.radius) { ship.y = ARENA.height - ship.radius; ship.vy = -Math.abs(ship.vy) * 0.6; }

  const aim = Math.atan2(input.mouseY - ship.y, input.mouseX - ship.x);
  ship.angle += clamp(angleDelta(ship.angle, aim), -SHIP.turnRate * dt, SHIP.turnRate * dt);

  if (ship.invulnerable > 0) ship.invulnerable -= dt;
  if (ship.dashCooldown > 0) ship.dashCooldown -= dt;
  if (ship.spreadTimer > 0) ship.spreadTimer -= dt;
  if (ship.magnetTimer > 0) ship.magnetTimer -= dt;

  let dashed = false;
  if ((input.dashing() || input.consume('Dash')) && ship.dashCooldown <= 0 && ship.dashTimer <= 0) {
    const dx = move.x !== 0 || move.y !== 0 ? move.x : Math.cos(ship.angle);
    const dy = move.x !== 0 || move.y !== 0 ? move.y : Math.sin(ship.angle);
    ship.dashX = dx;
    ship.dashY = dy;
    ship.dashTimer = SHIP.dashTime;
    ship.dashCooldown = SHIP.dashCooldown;
    dashed = true;
  }

  ship.fireTimer -= dt;
  if (input.firing() && ship.fireTimer <= 0) {
    fire(ship);
    ship.fireTimer = SHIP.fireInterval / timeScale;
  }
  return dashed;
}

export function updateBullets(bullets, dt) {
  for (const b of bullets) {
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.life -= dt;
    if (b.life <= 0 || b.x < -20 || b.x > ARENA.width + 20 || b.y < -20 || b.y > ARENA.height + 20) b.dead = true;
  }
}

export function updateComets(comets, dt, maws, timeScale) {
  for (const c of comets) {
    if (c.flash > 0) c.flash -= dt;
    c.rotation += c.spin * dt * timeScale;
    // Hunters lean toward the ship; the loop passes the ship in via vx/vy nudge.
    c.x += c.vx * dt * timeScale;
    c.y += c.vy * dt * timeScale;
    for (const maw of maws) {
      const d = distance(c.x, c.y, maw.x, maw.y);
      if (d < MAW.pullRadius && d > 1) {
        const pull = (MAW.pullStrength * 0.6 * dt) / Math.max(d, 40);
        c.vx += ((maw.x - c.x) / d) * pull;
        c.vy += ((maw.y - c.y) / d) * pull;
      }
      if (d < maw.radius + c.radius * 0.5) {
        c.dead = true; // the Maw eats comets: a quiet way to clear a wave
      }
    }
    // Drift back in from the edges instead of vanishing.
    if (c.x < -40) { c.x = -40; c.vx = Math.abs(c.vx); }
    if (c.x > ARENA.width + 40) { c.x = ARENA.width + 40; c.vx = -Math.abs(c.vx); }
    if (c.y < -40) { c.y = -40; c.vy = Math.abs(c.vy); }
    if (c.y > ARENA.height + 40) { c.y = ARENA.height + 40; c.vy = -Math.abs(c.vy); }
  }
}

export function updateShards(shards, ship, dt, magnetOn) {
  for (const s of shards) {
    s.life -= dt;
    if (s.life <= 0) { s.dead = true; continue; }
    s.rotation += s.spin * dt;
    const d = distance(s.x, s.y, ship.x, ship.y);
    const magnetRadius = magnetOn ? SHARD.magnetRadiusPowered : SHARD.magnetRadius;
    if (d < magnetRadius && d > 1) {
      const pull = 900 * dt;
      s.vx += ((ship.x - s.x) / d) * pull;
      s.vy += ((ship.y - s.y) / d) * pull;
      const speed = Math.hypot(s.vx, s.vy);
      const cap = 520;
      if (speed > cap) { s.vx = (s.vx / speed) * cap; s.vy = (s.vy / speed) * cap; }
    } else {
      s.vx *= Math.pow(0.94, dt * 60);
      s.vy *= Math.pow(0.94, dt * 60);
    }
    s.x += s.vx * dt;
    s.y += s.vy * dt;
  }
}

export function updatePowerups(powerups, dt) {
  for (const p of powerups) {
    p.life -= dt;
    p.pulse += dt * 4;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.x < p.radius || p.x > ARENA.width - p.radius) p.vx *= -1;
    if (p.y < p.radius || p.y > ARENA.height - p.radius) p.vy *= -1;
    if (p.life <= 0) p.dead = true;
  }
}

export function updateMaws(maws, ship, dt) {
  for (const maw of maws) {
    maw.rotation += dt * 0.8;
    maw.x += maw.vx * dt;
    maw.y += maw.vy * dt;
    if (maw.x < 90 || maw.x > ARENA.width - 90) maw.vx *= -1;
    if (maw.y < 90 || maw.y > ARENA.height - 90) maw.vy *= -1;
    const d = distance(ship.x, ship.y, maw.x, maw.y);
    if (d < MAW.pullRadius && d > 1) {
      const pull = (MAW.pullStrength * dt) / Math.max(d, 50);
      ship.vx += ((maw.x - ship.x) / d) * pull;
      ship.vy += ((maw.y - ship.y) / d) * pull;
    }
  }
}

export function updateParticles(particles, dt) {
  for (const p of particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= Math.pow(0.96, dt * 60);
    p.vy *= Math.pow(0.96, dt * 60);
  }
}

export function updatePopups(popups, dt) {
  for (const p of popups) {
    p.life -= dt;
    p.y -= 34 * dt;
  }
}
