// NOVA HARVEST — tuning constants, palette and wave table.
// One place for every number a designer would tweak: arena size, ship
// feel, enemy pacing, scoring and the wave curve.

export const ARENA = { width: 1280, height: 720 };

export const PALETTE = {
  backgroundTop: '#070a1e',
  backgroundBottom: '#12082e',
  nebulaA: 'rgba(88, 40, 180, 0.20)',
  nebulaB: 'rgba(16, 120, 140, 0.16)',
  nebulaC: 'rgba(200, 60, 120, 0.12)',
  star: '#dfe8ff',
  ship: '#5ef2ff',
  shipGlow: '#19b8d8',
  bullet: '#ffe066',
  rock: '#b8a6c9',
  rockCore: '#ff9d5c',
  splitter: '#ff7ad9',
  hunter: '#ff5c5c',
  gold: '#ffd94d',
  shard: '#7dffb0',
  shardHot: '#ffb347',
  maw: '#0a0014',
  mawRing: '#c86bff',
  hud: '#eaf6ff',
  hudDim: '#8fa8c8',
  danger: '#ff5c7a',
  ok: '#7dffb0',
};

// Ship handling: thrust, drag and fire rate. The ship answers in the
// same frame: velocity changes the moment a key is down.
export const SHIP = {
  radius: 14,
  thrust: 1500,
  drag: 0.92, // per-second velocity retention factor (applied as pow)
  maxSpeed: 460,
  turnRate: 9.0, // radians per second toward the mouse
  fireInterval: 0.13,
  bulletSpeed: 640,
  bulletRadius: 4,
  dashSpeed: 780,
  dashCooldown: 1.6,
  dashTime: 0.16,
  invulnerableTime: 2.0,
  hulls: 3,
};

// Comet kinds. `shards` is how many score shards a kill drops.
export const COMET_KINDS = {
  rock: { radius: 26, hp: 1, speed: 70, shards: 4, score: 50, color: 'rock' },
  splitter: { radius: 22, hp: 2, speed: 95, shards: 5, score: 80, color: 'splitter' },
  hunter: { radius: 20, hp: 2, speed: 120, shards: 5, score: 120, color: 'hunter' },
  gold: { radius: 15, hp: 1, speed: 170, shards: 8, score: 200, color: 'gold' },
  mini: { radius: 11, hp: 1, speed: 150, shards: 2, score: 30, color: 'splitter' },
};

// Shards drift, then home to the ship when it is close. A shard picked
// up near the Maw pays triple: the risk bonus.
export const SHARD = {
  radius: 7,
  baseValue: 10,
  magnetRadius: 130,
  magnetRadiusPowered: 260,
  collectRadius: 26,
  riskRadius: 190,
  riskMultiplier: 3,
  lifetime: 14,
};

// Combo: each shard inside the window raises the chain. The multiplier
// grows 0.1 per link and caps at 5x. Overdrive doubles everything.
export const COMBO = {
  window: 2.5,
  perLink: 0.1,
  maxMultiplier: 5,
  overdriveAt: 40,
  overdriveTime: 8,
  overdriveScore: 2,
};

// The Maw: a drifting void that pulls everything toward it. Touching
// it costs a hull and flings the ship clear.
export const MAW = {
  radius: 46,
  pullRadius: 280,
  pullStrength: 340,
  driftSpeed: 26,
  maxCount: 2,
};

// Power-ups: kind, duration in seconds, drop chance per comet kill.
export const POWERUPS = {
  shield: { duration: 0, dropWeight: 3, label: 'AEGIS SHIELD', color: '#7dffb0' },
  spread: { duration: 12, dropWeight: 3, label: 'TRIPLE LANCE', color: '#ffe066' },
  magnet: { duration: 12, dropWeight: 3, label: 'TRACTOR COIL', color: '#5ef2ff' },
  chrono: { duration: 6, dropWeight: 2, label: 'CHRONO BRAKE', color: '#c86bff' },
  dropChance: 0.14,
};

// Wave curve: wave n spawns `base + perWave * n` comets, faster and
// meaner as n grows. Every third wave opens a Maw.
export function wavePlan(n) {
  return {
    comets: 5 + 2 * n,
    spawnInterval: Math.max(0.55, 1.5 - 0.09 * n),
    speedScale: 1 + 0.07 * (n - 1),
    hunterShare: Math.min(0.35, 0.05 + 0.04 * n),
    splitterShare: Math.min(0.3, 0.08 + 0.03 * n),
    goldChance: 0.06,
    maws: n >= 3 ? Math.min(MAW.maxCount, 1 + Math.floor((n - 3) / 3)) : 0,
    clearBonus: 100 * n,
  };
}

// Floating score text, particles and screen shake budgets.
export const FX = {
  maxParticles: 420,
  shakeOnHit: 14,
  shakeOnDeath: 7,
  popupLifetime: 0.9,
};
