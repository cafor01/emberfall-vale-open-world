// Emberfall Vale — make.fun entry program (Node 22, standard library only).
//
// Copies this repository's static game (game/) and its screenshots (screenshots/) into the output
// directory (MAKEFUN_OUTPUT_DIR, default /output) and writes dossier.json there with the vendored
// make.fun library. The game itself needs no build step: game/index.html plus ES modules in game/src.

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const root = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

/** The scorer's caps: the dossier text limit plus the tree, screenshot and path rules the gate applies. */
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

/** Copy game/ and screenshots/ beside main.ts into the output directory. */
function copyEntry(dest: string): void {
  mkdirSync(dest, { recursive: true });
  cpSync(join(root, 'game'), join(dest, 'game'), { recursive: true });
  mkdirSync(join(dest, 'screenshots'), { recursive: true });
  if (existsSync(join(root, 'screenshots'))) {
    cpSync(join(root, 'screenshots'), join(dest, 'screenshots'), { recursive: true });
  }
}

/**
 * Human-readable reasons buildDossier might refuse the copied entry. buildDossier stops at its
 * first refusal, so this walks the output tree and screenshots first and reports every one.
 */
function collectRefusals(dest: string): string[] {
  const problems: string[] = [];
  const gameDir = join(dest, 'game');
  const maxEntries = caps.game_max_files ?? Infinity;
  const maxBytes = caps.game_max_bytes ?? Infinity;
  const maxPath = caps.game_path_max_bytes ?? 1000;
  if (!existsSync(gameDir)) {
    problems.push('dossier: game/ is missing');
  } else {
    let entries = 0;
    let bytes = 0;
    let indexBytes = -1;
    const stack: string[] = [''];
    while (stack.length > 0) {
      const rel = stack.pop() as string;
      for (const item of readdirSync(rel === '' ? gameDir : join(gameDir, rel), { withFileTypes: true })) {
        const path = rel === '' ? item.name : `${rel}/${item.name}`;
        entries += 1;
        if (Buffer.byteLength(path) > maxPath) problems.push(`dossier cap: game/${path} is over ${maxPath} bytes`);
        const stat = lstatSync(join(gameDir, path));
        if (stat.isDirectory()) stack.push(path);
        else if (stat.isFile()) {
          bytes += stat.size;
          if (path === 'index.html') indexBytes = stat.size;
        } else problems.push(`dossier: game/${path} is not a plain file or directory`);
      }
    }
    if (entries > maxEntries) problems.push(`dossier cap: game/ has ${entries} entries (max ${maxEntries})`);
    if (bytes > maxBytes) problems.push(`dossier cap: game/ is ${bytes} bytes (max ${maxBytes})`);
    if (indexBytes < 0) problems.push('dossier: game/index.html is missing');
    else if (indexBytes > 1048576) problems.push(`dossier cap: game/index.html is ${indexBytes} bytes`);
  }

  const shotDir = join(dest, 'screenshots');
  if (!existsSync(shotDir)) {
    problems.push('dossier: screenshots/ is missing');
  } else {
    const shots = readdirSync(shotDir).filter((name) => !name.startsWith('.')).sort();
    if (shots.length < 3) problems.push(`dossier: screenshots/ holds only ${shots.length} image(s)`);
    if (shots.length > 4) problems.push(`dossier cap: screenshots/ has ${shots.length} images (max 4)`);
    for (const name of shots) {
      const stat = lstatSync(join(shotDir, name));
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) problems.push(`dossier: bad screenshot name ${name}`);
      if (stat.size > 262144) problems.push(`dossier cap: screenshots/${name} is ${stat.size} bytes (max 262144)`);
    }
  }
  return problems;
}

copyEntry(out);

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log(`main.ts: wrote ${join(out, 'dossier.json')} (${caps.text_max_bytes} byte source budget)`);
} catch (error) {
  if (!(error instanceof DossierError)) throw error;
  const reasons = collectRefusals(out);
  console.error(`main.ts: no dossier.json written: buildDossier refuses this entry:`);
  for (const line of reasons) console.error(`  ${line}`);
  console.error(`  (buildDossier: ${error.message})`);
  process.exitCode = 1;
}
