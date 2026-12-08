// Entrypoint for MONSOON CUP (Node 22/24 TypeScript, standard library only).
// Copies static game/ and screenshots/ into MAKEFUN_OUTPUT_DIR (or /output)
// and generates dossier.json via the unchanged kit library.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DossierError,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(outDir, { recursive: true });
cpSync(join(repoRoot, 'game'), join(outDir, 'game'), { recursive: true });

const shotsTarget = join(outDir, 'screenshots');
mkdirSync(shotsTarget, { recursive: true });
const shotsSource = join(repoRoot, 'screenshots');
if (existsSync(shotsSource)) {
  cpSync(shotsSource, shotsTarget, { recursive: true });
}

try {
  const dossierJson = buildDossier(outDir, caps);
  writeFileSync(join(outDir, 'dossier.json'), dossierJson);
} catch (error) {
  if (error instanceof DossierError) {
    console.error(`MONSOON CUP dossier refused: ${error.message}`);
    process.exitCode = 1;
  } else {
    throw error;
  }
}
