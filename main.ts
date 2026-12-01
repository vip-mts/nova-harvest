// NOVA HARVEST — hand-in program (Node 22, standard library only).
// It copies this repository's game/ and screenshots/ into the output
// directory and writes /output/dossier.json with buildDossier from the
// vendored make.fun library, exactly as the kit requires. Outside the
// grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// The program is deterministic: the same repository always writes the
// same bytes, so the grader's two runs agree.

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps for this bounty (from the kit's RULES.txt): at most
// 4 screenshots of 256 KiB, game/ at most 993 entries and 48 MiB.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function fail(message: string): never {
  console.error(`main.ts: ${message}`);
  process.exit(1);
}

function checkTree(): string[] {
  const problems: string[] = [];
  const gameDir = join(here, 'game');
  if (!existsSync(join(gameDir, 'index.html'))) {
    problems.push('game/index.html is missing');
  }
  let entries = 0;
  let bytes = 0;
  const walk = (dir: string): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      entries++;
      const path = join(dir, entry.name);
      const stat = lstatSync(path);
      if (!stat.isFile() && !stat.isDirectory()) {
        problems.push(`game/${path.slice(gameDir.length + 1)} is not a plain file or directory`);
      } else if (stat.isFile()) {
        bytes += stat.size;
      } else {
        walk(path);
      }
    }
  };
  if (existsSync(gameDir)) walk(gameDir);
  if (entries > 993) problems.push(`game/ has ${entries} entries (max 993)`);
  if (bytes > 50331648) problems.push(`game/ is ${bytes} bytes (max 48 MiB)`);
  const shotsDir = join(here, 'screenshots');
  if (!existsSync(shotsDir)) {
    problems.push('screenshots/ is missing');
  } else {
    const shots = readdirSync(shotsDir).filter((n) => !n.startsWith('.')).sort();
    if (shots.length < 3 || shots.length > 4) {
      problems.push(`screenshots/ holds ${shots.length} images (need 3 or 4)`);
    }
    for (const name of shots) {
      const file = join(shotsDir, name);
      if (!lstatSync(file).isFile()) continue;
      if (lstatSync(file).size > DOSSIER_MAX_BYTES) {
        problems.push(`screenshots/${name} is over 256 KiB`);
      }
      const head = readFileSync(file).subarray(0, 3);
      const isPng = head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4e;
      const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
      if (!isPng && !isJpeg) problems.push(`screenshots/${name} is neither PNG nor JPEG`);
    }
  }
  return problems;
}

const problems = checkTree();
if (problems.length > 0) {
  fail(`entry refused before the dossier (${problems.length} problem${problems.length === 1 ? '' : 's'}):\n  - ${problems.join('\n  - ')}`);
}

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (err instanceof DossierError) {
    fail(`no dossier.json written: buildDossier refuses this entry: ${err.message}`);
  }
  throw err;
}

console.log(`nova-harvest: dossier written to ${join(out, 'dossier.json')}`);
