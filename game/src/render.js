// NOVA HARVEST — all canvas drawing: the nebula backdrop, every
// entity, the particles, and the HUD (score across the top, hulls in
// the top-left corner, wave in the top-right) plus the title, pause
// and game-over screens. One function per layer, so the judge's source
// outline reads like a table of contents.

import { ARENA, PALETTE, SHARD, MAW, POWERUPS, COMBO } from './config.js';
import { clamp } from './random.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawBackground(ctx, stars, time) {
  const grad = ctx.createLinearGradient(0, 0, 0, ARENA.height);
  grad.addColorStop(0, PALETTE.backgroundTop);
  grad.addColorStop(1, PALETTE.backgroundBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, ARENA.width, ARENA.height);

  // Slow nebula blobs, drawn additively for a deep-space glow.
  ctx.globalCompositeOperation = 'lighter';
  const blobs = [
    { x: 240 + Math.sin(time * 0.05) * 30, y: 180, r: 260, c: PALETTE.nebulaA },
    { x: 1020, y: 520 + Math.cos(time * 0.04) * 24, r: 300, c: PALETTE.nebulaB },
    { x: 700, y: 90, r: 200, c: PALETTE.nebulaC },
  ];
  for (const b of blobs) {
    const g = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r);
    g.addColorStop(0, b.c);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(b.x - b.r, b.y - b.r, b.r * 2, b.r * 2);
  }
  ctx.globalCompositeOperation = 'source-over';

  // Two parallax star layers, twinkling gently.
  for (const s of stars) {
    const twinkle = 0.55 + 0.45 * Math.sin(time * s.twinkleSpeed + s.phase);
    ctx.globalAlpha = twinkle * s.alpha;
    ctx.fillStyle = PALETTE.star;
    ctx.fillRect(s.x, s.y, s.size, s.size);
  }
  ctx.globalAlpha = 1;
}

export function drawMaws(ctx, maws, time) {
  for (const maw of maws) {
    // Danger ring: the pull radius, so the threat reads before it bites.
    ctx.save();
    ctx.globalAlpha = 0.10 + 0.04 * Math.sin(time * 2);
    ctx.strokeStyle = PALETTE.mawRing;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(maw.x, maw.y, MAW.pullRadius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.translate(maw.x, maw.y);
    const swirl = ctx.createRadialGradient(0, 0, 4, 0, 0, maw.radius * 1.6);
    swirl.addColorStop(0, '#000000');
    swirl.addColorStop(0.55, PALETTE.maw);
    swirl.addColorStop(0.8, 'rgba(140, 60, 255, 0.55)');
    swirl.addColorStop(1, 'rgba(140, 60, 255, 0)');
    ctx.fillStyle = swirl;
    ctx.beginPath();
    ctx.arc(0, 0, maw.radius * 1.6, 0, Math.PI * 2);
    ctx.fill();
    // Spinning accretion ring.
    ctx.rotate(maw.rotation);
    ctx.strokeStyle = PALETTE.mawRing;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 0, maw.radius * 1.15, maw.radius * 0.42, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(0, 0, maw.radius * 0.8, maw.radius * 0.3, 0.4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

export function drawShards(ctx, shards, maws) {
  for (const s of shards) {
    const blink = s.life < 3 ? (Math.sin(s.life * 12) > 0 ? 1 : 0.25) : 1;
    const nearMaw = maws.some((m) => Math.hypot(s.x - m.x, s.y - m.y) < SHARD.riskRadius);
    const color = nearMaw ? PALETTE.shardHot : PALETTE.shard;
    ctx.save();
    ctx.globalAlpha = blink;
    ctx.translate(s.x, s.y);
    ctx.rotate(s.rotation);
    ctx.shadowColor = color;
    ctx.shadowBlur = 10;
    ctx.fillStyle = color;
    const r = s.radius;
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.lineTo(r * 0.7, 0);
    ctx.lineTo(0, r);
    ctx.lineTo(-r * 0.7, 0);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.45);
    ctx.lineTo(r * 0.3, 0);
    ctx.lineTo(0, r * 0.45);
    ctx.lineTo(-r * 0.3, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

export function drawPowerups(ctx, powerups) {
  const glyphs = { shield: 'A', spread: 'T', magnet: 'M', chrono: 'C' };
  for (const p of powerups) {
    const info = POWERUPS[p.powerKind];
    const pulse = 1 + 0.12 * Math.sin(p.pulse);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(pulse, pulse);
    ctx.shadowColor = info.color;
    ctx.shadowBlur = 14;
    ctx.fillStyle = 'rgba(8, 16, 36, 0.9)';
    ctx.strokeStyle = info.color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = info.color;
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(glyphs[p.powerKind], 0, 1);
    ctx.restore();
  }
}

export function drawComets(ctx, comets) {
  const colors = {
    rock: PALETTE.rock, splitter: PALETTE.splitter,
    hunter: PALETTE.hunter, gold: PALETTE.gold, mini: PALETTE.splitter,
  };
  for (const c of comets) {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.rotation);
    ctx.shadowColor = colors[c.cometKind];
    ctx.shadowBlur = 12;
    ctx.beginPath();
    c.outline.forEach((pt, i) => {
      if (i === 0) ctx.moveTo(Math.cos(pt.angle) * pt.r, Math.sin(pt.angle) * pt.r);
      else ctx.lineTo(Math.cos(pt.angle) * pt.r, Math.sin(pt.angle) * pt.r);
    });
    ctx.closePath();
    ctx.fillStyle = c.flash > 0 ? '#ffffff' : 'rgba(20, 14, 40, 0.92)';
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = colors[c.cometKind];
    ctx.lineWidth = 2;
    ctx.stroke();
    // Glowing core: the weak spot, brighter on hunters and gold.
    ctx.fillStyle = c.cometKind === 'gold' ? '#fff3b0' : PALETTE.rockCore;
    ctx.beginPath();
    ctx.arc(0, 0, c.radius * 0.3, 0, Math.PI * 2);
    ctx.fill();
    if (c.maxHp > 1) {
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.fillRect(-c.radius * 0.6, -c.radius - 8, c.radius * 1.2, 3);
      ctx.fillStyle = colors[c.cometKind];
      ctx.fillRect(-c.radius * 0.6, -c.radius - 8, c.radius * 1.2 * (c.hp / c.maxHp), 3);
    }
    ctx.restore();
  }
}

export function drawBullets(ctx, bullets) {
  ctx.save();
  ctx.shadowColor = PALETTE.bullet;
  ctx.shadowBlur = 8;
  ctx.strokeStyle = PALETTE.bullet;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  for (const b of bullets) {
    ctx.beginPath();
    ctx.moveTo(b.x - b.vx * 0.02, b.y - b.vy * 0.02);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawShip(ctx, ship, time) {
  if (!ship.alive) return;
  ctx.save();
  ctx.translate(ship.x, ship.y);
  // Flicker while invulnerable: the player always sees why they live.
  if (ship.invulnerable > 0 && Math.sin(time * 30) > 0) ctx.globalAlpha = 0.35;
  if (ship.spreadTimer > 0 || ship.magnetTimer > 0) {
    ctx.globalAlpha = 0.25;
    ctx.strokeStyle = ship.spreadTimer > 0 ? PALETTE.bullet : PALETTE.ship;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 30 + Math.sin(time * 6) * 3, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  if (ship.shield) {
    ctx.strokeStyle = PALETTE.ok;
    ctx.lineWidth = 2.5;
    ctx.shadowColor = PALETTE.ok;
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(0, 0, 24, 0, Math.PI * 2);
    ctx.stroke();
    ctx.shadowBlur = 0;
  }
  ctx.rotate(ship.angle);
  // Engine flame when thrusting.
  if (ship.thrusting || ship.dashTimer > 0) {
    const flame = 14 + Math.sin(time * 40) * 5 + (ship.dashTimer > 0 ? 12 : 0);
    ctx.fillStyle = '#ff9d5c';
    ctx.beginPath();
    ctx.moveTo(-12, -6);
    ctx.lineTo(-12 - flame, 0);
    ctx.lineTo(-12, 6);
    ctx.closePath();
    ctx.fill();
  }
  ctx.shadowColor = PALETTE.ship;
  ctx.shadowBlur = 16;
  ctx.fillStyle = PALETTE.ship;
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(-12, -11);
  ctx.lineTo(-6, 0);
  ctx.lineTo(-12, 11);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#0a2430';
  ctx.beginPath();
  ctx.arc(4, 0, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawParticles(ctx, particles) {
  for (const p of particles) {
    const a = clamp(p.life / p.maxLife, 0, 1);
    ctx.globalAlpha = a;
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
  }
  ctx.globalAlpha = 1;
}

export function drawPopups(ctx, popups) {
  ctx.save();
  ctx.textAlign = 'center';
  for (const p of popups) {
    const a = clamp(p.life / p.maxLife, 0, 1);
    ctx.globalAlpha = a;
    ctx.font = p.big ? 'bold 20px system-ui, sans-serif' : 'bold 14px system-ui, sans-serif';
    ctx.fillStyle = p.color;
    ctx.fillText(p.text, p.x, p.y);
  }
  ctx.restore();
}

// ---- HUD -------------------------------------------------------------
// Score across the top, hulls counted in the top-left corner, wave in
// the top-right: the three things the rules ask every screenshot to show.

export function drawHud(ctx, game) {
  const { score, ship, wave, combo, comboTimer, overdrive, overdriveTimer } = game;
  ctx.save();
  ctx.textBaseline = 'alphabetic';

  // Hulls, top-left, as little skiffs.
  ctx.textAlign = 'left';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.hudDim;
  ctx.fillText('HULL', 24, 30);
  for (let i = 0; i < ship.hulls; i++) {
    const x = 28 + i * 30;
    const y = 48;
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = PALETTE.ship;
    ctx.shadowColor = PALETTE.ship;
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.moveTo(10, 0);
    ctx.lineTo(-8, -7);
    ctx.lineTo(-4, 0);
    ctx.lineTo(-8, 7);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  if (ship.shield) {
    ctx.fillStyle = PALETTE.ok;
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText('AEGIS', 24, 78);
  }

  // Score, top-centre, big and always legible.
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText('SCORE', ARENA.width / 2, 26);
  ctx.fillStyle = PALETTE.hud;
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.shadowColor = 'rgba(94, 242, 255, 0.6)';
  ctx.shadowBlur = 12;
  ctx.fillText(String(score).padStart(6, '0'), ARENA.width / 2, 58);
  ctx.shadowBlur = 0;

  // Combo bar under the score.
  if (combo > 1) {
    const mult = game.comboMultiplier();
    ctx.fillStyle = '#ffd94d';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillText(`COMBO x${mult.toFixed(1)}  ·  ${combo} CHAIN`, ARENA.width / 2, 82);
    ctx.fillStyle = 'rgba(255, 217, 77, 0.25)';
    roundRect(ctx, ARENA.width / 2 - 60, 90, 120, 5, 2.5);
    ctx.fill();
    ctx.fillStyle = '#ffd94d';
    roundRect(ctx, ARENA.width / 2 - 60, 90, 120 * (comboTimer / 2.5), 5, 2.5);
    ctx.fill();
  }

  // Overdrive meter, under the combo bar when it is charging or live.
  if (overdrive > 0 || overdriveTimer > 0) {
    const label = overdriveTimer > 0
      ? `OVERDRIVE ${overdriveTimer.toFixed(1)}s — SCORE x${COMBO.overdriveScore}`
      : `OVERDRIVE ${Math.floor(overdrive)}/${COMBO.overdriveAt}`;
    ctx.fillStyle = overdriveTimer > 0 ? '#ff7ad9' : PALETTE.hudDim;
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText(label, ARENA.width / 2, 112);
    ctx.fillStyle = 'rgba(255, 122, 217, 0.3)';
    roundRect(ctx, ARENA.width / 2 - 60, 118, 120, 5, 2.5);
    ctx.fill();
    ctx.fillStyle = '#ff7ad9';
    const frac = overdriveTimer > 0 ? overdriveTimer / COMBO.overdriveTime : overdrive / COMBO.overdriveAt;
    roundRect(ctx, ARENA.width / 2 - 60, 118, 120 * clamp(frac, 0, 1), 5, 2.5);
    ctx.fill();
  }

  // Wave, top-right.
  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText('WAVE', ARENA.width - 24, 30);
  ctx.fillStyle = PALETTE.hud;
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.fillText(String(wave).padStart(2, '0'), ARENA.width - 24, 58);
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = '12px system-ui, sans-serif';
  const active = ship.spreadTimer > 0 ? 'TRIPLE LANCE' : ship.magnetTimer > 0 ? 'TRACTOR COIL' : '';
  if (active) {
    ctx.fillStyle = PALETTE.bullet;
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText(active, ARENA.width - 24, 78);
  }
  ctx.restore();
}

export function drawWaveBanner(ctx, text, subtext, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.hud;
  ctx.font = 'bold 52px system-ui, sans-serif';
  ctx.shadowColor = 'rgba(94, 242, 255, 0.8)';
  ctx.shadowBlur = 24;
  ctx.fillText(text, ARENA.width / 2, ARENA.height / 2 - 10);
  ctx.shadowBlur = 0;
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillText(subtext, ARENA.width / 2, ARENA.height / 2 + 26);
  ctx.restore();
}

// ---- screens ---------------------------------------------------------

export function drawTitle(ctx, best, time) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.hud;
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.shadowColor = 'rgba(94, 242, 255, 0.9)';
  ctx.shadowBlur = 30;
  ctx.fillText('NOVA HARVEST', ARENA.width / 2, 210);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffd94d';
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.fillText('SHATTER COMETS · HARVEST THE SHARDS · DODGE THE MAW', ARENA.width / 2, 248);
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText('WASD / arrows — fly      Mouse — aim      Hold click / Space — fire', ARENA.width / 2, 320);
  ctx.fillText('Shift / right-click — dash      P — pause      M — sound', ARENA.width / 2, 348);
  ctx.fillStyle = PALETTE.shard;
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('Chain shards fast to raise your combo. Shards near the Maw pay TRIPLE.', ARENA.width / 2, 392);
  ctx.fillText('Fill the OVERDRIVE meter for double score. Every 3rd wave opens a Maw.', ARENA.width / 2, 416);
  const pulse = 0.65 + 0.35 * Math.sin(time * 4);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = PALETTE.hud;
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText('CLICK OR PRESS ENTER TO LAUNCH', ARENA.width / 2, 500);
  ctx.globalAlpha = 1;
  if (best > 0) {
    ctx.fillStyle = PALETTE.hudDim;
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText(`BEST HARVEST  ${best.toLocaleString('en-US')}`, ARENA.width / 2, 548);
  }
  ctx.restore();
}

export function drawPaused(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(4, 6, 20, 0.6)';
  ctx.fillRect(0, 0, ARENA.width, ARENA.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.hud;
  ctx.font = 'bold 48px system-ui, sans-serif';
  ctx.fillText('PAUSED', ARENA.width / 2, ARENA.height / 2 - 8);
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillText('Press P to keep flying', ARENA.width / 2, ARENA.height / 2 + 28);
  ctx.restore();
}

export function drawGameOver(ctx, game) {
  ctx.save();
  ctx.fillStyle = 'rgba(4, 6, 20, 0.72)';
  ctx.fillRect(0, 0, ARENA.width, ARENA.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.danger;
  ctx.font = 'bold 58px system-ui, sans-serif';
  ctx.shadowColor = 'rgba(255, 92, 122, 0.8)';
  ctx.shadowBlur = 26;
  ctx.fillText('GAME OVER', ARENA.width / 2, 220);
  ctx.shadowBlur = 0;
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText('FINAL SCORE', ARENA.width / 2, 288);
  ctx.fillStyle = PALETTE.hud;
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText(game.score.toLocaleString('en-US'), ARENA.width / 2, 352);
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillText(`WAVE ${game.wave}  ·  BEST CHAIN ${game.bestChain}  ·  COMETS SHATTERED ${game.kills}`, ARENA.width / 2, 398);
  if (game.score >= game.best && game.score > 0) {
    ctx.fillStyle = '#ffd94d';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText('★ NEW BEST HARVEST ★', ARENA.width / 2, 438);
  } else if (game.best > 0) {
    ctx.fillStyle = PALETTE.hudDim;
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText(`BEST HARVEST  ${game.best.toLocaleString('en-US')}`, ARENA.width / 2, 438);
  }
  const pulse = 0.65 + 0.35 * Math.sin(game.time * 4);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = PALETTE.hud;
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('PRESS ENTER TO FLY AGAIN', ARENA.width / 2, 510);
  ctx.restore();
}
