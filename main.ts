// Golden Hour Derby — the hand-in program.
//
// Node 22+, standard library only. It gathers this repository's game/
// and screenshots/ into the output directory and writes dossier.json,
// the summary the judge reads, through the vendored make.fun library.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output. The run
// is deterministic: the same repository always yields the same output
// bytes, because nothing here reads the clock, the network, or any
// environment variable besides the output directory itself.
//
// Safety rule learned from an earlier entry: never remove the output
// directory itself. The grader may mount it root-owned, so removing it
// fails with EACCES. Clear only the entries inside it, one by one.

import { chmodSync, cpSync, existsSync, lstatSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

// Caps the sealed scorer enforces: the dossier text cap shapes the
// dossier's bytes; the rest refuse an entry the scorer would refuse —
// more than 4 screenshots, one over 256 KiB, more than 993 files under
// game/, 48 MiB of game files in all, or a game path over 1000 bytes.
const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

const HERE = fileURLToPath(new URL('.', import.meta.url));
const OUT = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

/** Relative file paths under `dir`, deepest first, sorted at each level. */
function treeFiles(dir, prefix = '') {
  const out = [];
  const entries = readdirSync(dir, { withFileTypes: true })
    .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  for (const entry of entries) {
    const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) out.push(...treeFiles(join(dir, entry.name), rel));
    else if (entry.isFile()) out.push(rel);
  }
  return out;
}

/** "game/: 11 files, 58,412 bytes" — one line for the run log. */
function treeLine(label, dir) {
  if (!existsSync(dir)) return `${label}/: missing`;
  const files = treeFiles(dir);
  const bytes = files.reduce((total, f) => total + statSync(join(dir, f)).size, 0);
  return `${label}/: ${files.length} files, ${bytes.toLocaleString('en-US')} bytes`;
}

function fail(message) {
  console.error(`main.ts: ${message}`);
  process.exitCode = 1;
}

/** Every file under `dir` readable by any user (0644), every directory 0755. */
function chmodOutputTree(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, entry.name);
    if (entry.isDirectory()) {
      chmodSync(p, 0o755);
      chmodOutputTree(p);
    } else if (entry.isFile()) {
      chmodSync(p, 0o644);
    }
  }
}

/** A refusal from buildDossier, translated into what is actually wrong. */
function refusalLines(err) {
  const lines = [`no dossier.json written: ${err.message}`];
  const gameDir = join(OUT, 'game');
  const shotsDir = join(OUT, 'screenshots');
  lines.push(`  ${treeLine('game', gameDir)}`);
  lines.push(`  ${treeLine('screenshots', shotsDir)}`);
  if (existsSync(shotsDir)) {
    for (const name of readdirSync(shotsDir).sort()) {
      const size = statSync(join(shotsDir, name)).size;
      if (size > CAPS.screenshots.max_bytes) {
        lines.push(`  screenshots/${name} is ${size.toLocaleString('en-US')} bytes (max 262,144)`);
      }
    }
  }
  return lines.join('\n');
}

function main() {
  // Never wipe the repository itself: a mis-set MAKEFUN_OUTPUT_DIR
  // pointing inside the repo would delete the game it hands in.
  const outAbs = resolve(OUT);
  const repoAbs = resolve(HERE);
  if (outAbs === repoAbs || outAbs.startsWith(`${repoAbs}/`)) {
    return fail(`MAKEFUN_OUTPUT_DIR must not point inside the repository (${OUT})`);
  }

  // Prepare the output directory, but never remove it: clear only the
  // entries inside it, so a root-owned grader mount still works.
  mkdirSync(OUT, { recursive: true });
  for (const entry of readdirSync(OUT)) {
    const p = join(OUT, entry);
    const st = lstatSync(p);
    if (st.isDirectory() && !st.isSymbolicLink()) rmSync(p, { recursive: true, force: true });
    else rmSync(p, { force: true });
  }

  cpSync(join(HERE, 'game'), join(OUT, 'game'), { recursive: true });
  if (existsSync(join(HERE, 'screenshots'))) {
    cpSync(join(HERE, 'screenshots'), join(OUT, 'screenshots'), { recursive: true });
  }

  try {
    writeFileSync(join(OUT, 'dossier.json'), buildDossier(OUT, CAPS));
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    return fail(refusalLines(err));
  }
  chmodOutputTree(OUT);
  chmodSync(join(OUT, 'dossier.json'), 0o644);

  console.log(`main.ts: ${treeLine('game', join(OUT, 'game'))}`);
  console.log(`main.ts: ${treeLine('screenshots', join(OUT, 'screenshots'))}`);
  console.log(`main.ts: dossier.json ${statSync(join(OUT, 'dossier.json')).size.toLocaleString('en-US')} bytes`);
}

main();
