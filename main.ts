// Comet Cup Soccer entry point: Node 22, standard library only.
//
// Copies game/ and screenshots/ from this repository to /output and writes
// /output/dossier.json with buildDossier from vendor/makefun-game.ts.
//
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// vendor/makefun-game.ts is the kit's copy, unchanged (sha256 matches kit.json).
// buildDossier's caps are flat: { text_max_bytes, screenshots: { max, max_bytes },
// game_max_files, game_max_bytes, game_path_max_bytes } — verified against
// vendor/makefun-game.ts (DossierCaps, lines 169-175).

import { copyFileSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));

// The gate's caps for this bounty: game/ at most 993 files and directories
// and 48 MiB in all, index.html at most 1 MiB, 3-4 screenshots at most
// 256 KiB each, dossier at most 1.5 MiB, source text at most 160 KiB.
const TEXT_MAX_BYTES = 163_840;
const SCREENSHOT_CAPS = { max: 4, max_bytes: 262_144 };
const GAME_MAX_FILES = 993;
const GAME_MAX_BYTES = 50_331_648;
const GAME_PATH_MAX_BYTES = 1000;
const IMAGE_NAME = /^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/;

const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

/** Copy a directory tree of regular files into `to`; returns [files, bytes]. */
function copyTree(from: string, to: string): [number, number] {
  let files = 0;
  let bytes = 0;
  let entries = 0;
  const walk = (src: string, dst: string) => {
    mkdirSync(dst, { recursive: true });
    for (const name of readdirSync(src)) {
      if (name.startsWith('.')) continue;
      entries += 1;
      const srcPath = join(src, name);
      const dstPath = join(dst, name);
      const st = statSync(srcPath);
      if (st.isDirectory()) {
        walk(srcPath, dstPath);
      } else if (st.isFile()) {
        copyFileSync(srcPath, dstPath);
        files += 1;
        bytes += st.size;
      }
    }
  };
  walk(from, to);
  return [files, bytes];
}

const gameDir = join(here, 'game');
if (!existsSync(join(gameDir, 'index.html'))) {
  process.stderr.write('comet cup soccer: game/index.html is missing\n');
  process.exit(1);
}
const indexBytes = statSync(join(gameDir, 'index.html')).size;
if (indexBytes > 1_048_576) {
  process.stderr.write('comet cup soccer: game/index.html is over 1 MiB\n');
  process.exit(1);
}

mkdirSync(out, { recursive: true });
const [gameFiles, gameBytes] = copyTree(gameDir, join(out, 'game'));
if (gameFiles > GAME_MAX_FILES || gameBytes > GAME_MAX_BYTES) {
  process.stderr.write(`comet cup soccer: game/ is over its cap (${gameFiles} files, ${gameBytes} bytes)\n`);
  process.exit(1);
}

const shotsDir = join(here, 'screenshots');
const shots: string[] = [];
if (existsSync(shotsDir)) {
  mkdirSync(join(out, 'screenshots'), { recursive: true });
  for (const name of readdirSync(shotsDir)) {
    if (name.startsWith('.')) continue;
    if (!IMAGE_NAME.test(name)) {
      process.stderr.write(`comet cup soccer: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters\n`);
      process.exit(1);
    }
    const size = statSync(join(shotsDir, name)).size;
    if (size > SCREENSHOT_CAPS.max_bytes) {
      process.stderr.write(`comet cup soccer: screenshots/${name} is over 256 KiB\n`);
      process.exit(1);
    }
    copyFileSync(join(shotsDir, name), join(out, 'screenshots', name));
    shots.push(name);
  }
}
if (shots.length < 3 || shots.length > 4) {
  process.stderr.write(`comet cup soccer: warning: ${shots.length} screenshot(s) in screenshots/; the gate wants 3 or 4\n`);
}

// The dossier is written last: the scorer rebuilds it from this /output and compares bytes.
writeFileSync(
  join(out, 'dossier.json'),
  buildDossier(out, {
    text_max_bytes: TEXT_MAX_BYTES,
    screenshots: SCREENSHOT_CAPS,
    game_max_files: GAME_MAX_FILES,
    game_max_bytes: GAME_MAX_BYTES,
    game_path_max_bytes: GAME_PATH_MAX_BYTES,
  }),
);

process.stdout.write(
  `comet cup soccer: wrote ${join(out, 'game')} (${gameFiles} files, ${gameBytes} bytes), ` +
    `${join(out, 'screenshots')} (${shots.length} images) and ${join(out, 'dossier.json')}\n`,
);
