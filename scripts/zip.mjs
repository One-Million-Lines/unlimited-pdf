/**
 * Packages each built target directory into a store-ready ZIP.
 * Creates dist-zip/{name}-{browser}-{version}.zip with a SHA-256 sidecar.
 *
 * Uses the fflate library (already a production dependency of this project).
 * Run after `npm run build`:
 *   node scripts/zip.mjs
 */
import { readdirSync, readFileSync, mkdirSync, statSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { zipSync } from 'fflate';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');
const DIST = resolve(ROOT, 'dist');
const ZIP_DIR = resolve(ROOT, 'dist-zip');
const ALL_TARGETS = ['chrome', 'edge', 'firefox'];

function walk(dir, base = dir, out = {}) {
  for (const name of readdirSync(dir)) {
    if (name === '.stage') continue;
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full, base, out);
    else out[relative(base, full).split('\\').join('/')] = new Uint8Array(readFileSync(full));
  }
  return out;
}

function main() {
  const pkg = JSON.parse(readFileSync(resolve(ROOT, 'package.json'), 'utf8'));
  const version = pkg.version;

  mkdirSync(ZIP_DIR, { recursive: true });
  console.log(`\n▶ Packaging unlimited-pdf v${version}`);

  for (const target of ALL_TARGETS) {
    const dir = resolve(DIST, target);
    if (!existsSync(dir)) {
      console.warn(`  ⚠ dist/${target}/ not found — skipping (run build first)`);
      continue;
    }
    const files = walk(dir);
    const zipped = zipSync(files, { level: 9 });
    const zipName = `unlimited-pdf-${target}-${version}.zip`;
    const zipPath = resolve(ZIP_DIR, zipName);
    writeFileSync(zipPath, zipped);

    const hash = createHash('sha256').update(zipped).digest('hex');
    writeFileSync(resolve(ZIP_DIR, `${zipName}.sha256.txt`), `${hash}  ${zipName}\n`);

    console.log(`  ✓ dist-zip/${zipName} (${(zipped.length / 1024).toFixed(0)} KB)`);
  }

  console.log('\n✅ Packaging complete.\n');
}

main();
