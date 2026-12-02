// VOIDSTORM — hand-in program for make.fun's "Make the best arcade game"
// bounty (Node 22, standard library only).
//
// The game itself is the static site in game/ (open game/index.html in a
// desktop browser; it needs no build step and makes no network request). This
// program delivers it: it copies game/ and screenshots/ from beside this file
// into the output directory and writes dossier.json there with the vendored
// make.fun library — the summary of screenshots and source the judge reads.
//
// Inside the grader the output directory is /output; anywhere else,
// MAKEFUN_OUTPUT_DIR names it instead:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Play the game locally with:  node serve.ts   (then http://localhost:8080)

import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repoDir = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps for this bounty, as the kit states them: the dossier's
// source text is capped at 160 KiB; at most 4 screenshots of 256 KiB each;
// game/ holds at most 993 entries and 48 MiB with no path over 1000 bytes.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

// Replace a delivered folder's contents without removing the folder itself:
// the output directory can be a mounted volume whose root must stay put.
function deliver(folder: string) {
  const from = join(repoDir, folder);
  const to = join(outDir, folder);
  mkdirSync(to, { recursive: true });
  for (const entry of readdirSync(to)) {
    rmSync(join(to, entry), { recursive: true, force: true });
  }
  if (existsSync(from)) cpSync(from, to, { recursive: true });
}

mkdirSync(outDir, { recursive: true });
deliver('game');
deliver('screenshots');

try {
  const dossier = buildDossier(outDir, caps);
  writeFileSync(join(outDir, 'dossier.json'), dossier);
  console.log(`main.ts: delivered game/ and screenshots/ with dossier.json (${dossier.length} bytes)`);
} catch (err) {
  if (err instanceof DossierError) {
    // The grader hides a run's output, so this message is for local runs:
    // fix the named cap, then run again before submitting.
    console.error(`main.ts: no dossier.json written — ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
