# NOVA HARVEST

[![make.fun](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/vip-mts/nova-harvest/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/vip-mts/nova-harvest/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)

An original arcade game for the make.fun "best arcade game" bounty.
You pilot a salvage skiff through a comet field: shatter comets with
your lance, harvest the shards they drop, chain pickups into a combo,
and keep clear of the Maw — a drifting void that swallows comets and
pulls your ship in. Shards gathered near the Maw pay triple. Fill the
overdrive meter for double score. Every third wave opens a Maw.

## How to play

- **WASD / arrows** — fly (thrust + inertia, soft walls)
- **Mouse** — aim · **hold click / Space** — fire the lance
- **Shift / right-click** — dash through danger
- **P** — pause · **M** — mute · **Enter** — start / restart

Score sits at the top, hulls in the top-left corner, wave number in
the top-right. Lose all 3 hulls and the game-over screen shows your
final score, best chain and comets shattered.

## Depth

- **Combo chains**: each shard inside the 2.5 s window raises the
  multiplier (up to x5); a hit resets it.
- **Risk pays**: shards near the Maw are worth x3, shown as amber.
- **Overdrive**: every 40 shards charges double-score mode (8 s).
- **Escalation**: waves add comets, speed, hunters that steer at you,
  splitters that break into minis, and rare gold comets worth 8 shards.
- **Power-ups**: Aegis shield, Triple Lance, Tractor Coil, Chrono Brake.
- **Sound**: fully synthesized WebAudio effects + a quiet bass/sparkle
  sequencer. No audio files, no network requests.

## Layout

- `game/` — the playable game, static files only (`index.html` opens
  in desktop Chrome and plays offline)
  - `game/src/config.js` — tuning, palette, wave curve
  - `game/src/random.js` — seeded RNG + math helpers
  - `game/src/audio.js` — synthesized sound + music sequencer
  - `game/src/input.js` — keyboard, mouse and touch
  - `game/src/entities.js` — ship, comets, shards, Maw, particles
  - `game/src/waves.js` — the wave director
  - `game/src/render.js` — canvas drawing, HUD and screens
  - `game/src/shots.js` — deterministic screenshot staging
  - `game/src/main.js` — state machine, collisions, scoring
- `main.ts` — Node 22 hand-in program: copies `game/` +
  `screenshots/` to `/output` and writes `dossier.json`
- `screenshots/` — real renders of the game's own code
- `vendor/makefun-game.ts` — the kit's library, unchanged

## Play-test locally

```sh
node serve.ts        # game/ on http://localhost:8080
```

Screenshots are staged deterministically from the game's own code:

```sh
http://localhost:8080/?shot=start&seed=7
http://localhost:8080/?shot=play&seed=7
http://localhost:8080/?shot=end&seed=7
```

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## License

MIT — see `LICENSE`.
