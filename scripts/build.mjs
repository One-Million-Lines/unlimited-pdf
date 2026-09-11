/**
 * Cross-browser build for UnlimitedPDF.
 *
 * Passes:
 *   1. Service worker  → staging/service-worker.js  (ESM, Vite/Rollup)
 *   2. HTML pages      → staging/{popup,workspace,options}/index.html + assets/
 *   3. Per-target assembly → dist/{chrome,edge,firefox}/ with browser manifest
 *
 * Usage:
 *   node scripts/build.mjs                    # same as --target=all
 *   node scripts/build.mjs --target=chrome
 *   node scripts/build.mjs --target=firefox
 *   node scripts/build.mjs --target=all
 *   node scripts/build.mjs --target=chrome --watch
 */
import { build as viteBuild } from 'vite';
import preact from '@preact/preset-vite';
import * as esbuild from 'esbuild';
import {
  cpSync, existsSync, mkdirSync, rmSync, writeFileSync, watch as fsWatch,
} from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');
const SRC = resolve(ROOT, 'src');
const DIST = resolve(ROOT, 'dist');
const STAGE = resolve(DIST, '.stage');
const ALIAS = { '@': SRC };

const ALL_TARGETS = ['chrome', 'edge', 'firefox'];

const args = process.argv.slice(2);
const has = (name) => args.includes(`--${name}`);
const getArg = (name) => {
  const hit = args.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.split('=').slice(1).join('=') : undefined;
};

const targetArg = getArg('target') ?? 'all';

if (targetArg !== 'all' && !ALL_TARGETS.includes(targetArg)) {
  console.error(`Unknown target "${targetArg}". Use chrome | edge | firefox | all.`);
  process.exit(1);
}

const targets = targetArg === 'all' ? ALL_TARGETS : [targetArg];

/** Bundle src/config/manifest.ts in memory and call buildManifest(target). */
async function loadManifest(target) {
  const res = await esbuild.build({
    entryPoints: [resolve(SRC, 'config/manifest.ts')],
    bundle: true,
    format: 'esm',
    platform: 'node',
    write: false,
    alias: ALIAS,
    logLevel: 'silent',
  });
  const code = res.outputFiles[0].text;
  const url = 'data:text/javascript;base64,' + Buffer.from(code).toString('base64');
  const mod = await import(url);
  const fn = mod.buildManifest ?? mod.default;
  return typeof fn === 'function' ? fn(target) : fn;
}

/** Pass 1 — service worker as a self-contained ES module. */
async function buildServiceWorker() {
  await viteBuild({
    root: ROOT,
    configFile: false,
    logLevel: 'warn',
    resolve: { alias: ALIAS },
    build: {
      outDir: STAGE,
      emptyOutDir: true,
      target: 'es2022',
      minify: true,
      reportCompressedSize: false,
      rollupOptions: {
        input: resolve(SRC, 'background/service-worker.ts'),
        output: {
          format: 'esm',
          entryFileNames: 'service-worker.js',
          inlineDynamicImports: true,
        },
      },
    },
  });
}

/** Pass 2 — extension HTML pages + their dedicated/pdf.js workers. */
async function buildPages() {
  await viteBuild({
    root: resolve(SRC, 'ui'),
    base: './',
    configFile: false,
    logLevel: 'warn',
    resolve: { alias: ALIAS },
    worker: { format: 'es' },
    plugins: [preact()],
    build: {
      outDir: STAGE,
      emptyOutDir: false,
      target: 'es2022',
      minify: true,
      reportCompressedSize: false,
      rollupOptions: {
        input: {
          popup: resolve(SRC, 'ui/popup/index.html'),
          workspace: resolve(SRC, 'ui/workspace/index.html'),
          options: resolve(SRC, 'ui/options/index.html'),
        },
        output: {
          entryFileNames: 'assets/[name]-[hash].js',
          chunkFileNames: 'assets/[name]-[hash].js',
          assetFileNames: 'assets/[name]-[hash][extname]',
        },
      },
    },
  });
}

function copyDir(from, to) {
  if (!existsSync(from)) return;
  mkdirSync(to, { recursive: true });
  cpSync(from, to, { recursive: true });
}

async function buildAll() {
  console.log(`\n▶ Building unlimited-pdf → ${targets.join(', ')}`);

  // 1. Build JS + pages to staging (identical for all browsers).
  await buildServiceWorker();
  await buildPages();
  copyDir(resolve(ROOT, 'public/icons'), resolve(STAGE, 'icons'));
  copyDir(resolve(ROOT, 'public/_locales'), resolve(STAGE, '_locales'));

  // 2. Assemble each target directory with its browser-specific manifest.
  for (const target of targets) {
    const targetDir = resolve(DIST, target);
    if (existsSync(targetDir)) rmSync(targetDir, { recursive: true, force: true });
    copyDir(STAGE, targetDir);
    const manifest = await loadManifest(target);
    writeFileSync(resolve(targetDir, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
    console.log(`  ✓ ${target}: v${manifest.version} → dist/${target}/`);
  }

  // 3. Remove staging dir.
  if (existsSync(STAGE)) rmSync(STAGE, { recursive: true, force: true });
  console.log('\n✅ Build complete.\n');
}

/* -------------------------------- main -------------------------------- */

async function main() {
  await buildAll();

  if (has('watch')) {
    console.log('\n👀 Watching src/ for changes (Ctrl+C to stop)…');
    let timer = null;
    let building = false;
    fsWatch(SRC, { recursive: true }, () => {
      clearTimeout(timer);
      timer = setTimeout(async () => {
        if (building) return;
        building = true;
        try {
          await buildAll();
        } catch (e) {
          console.error('Rebuild failed:', e.message);
        } finally {
          building = false;
        }
      }, 200);
    });
  }
}

main().catch((e) => {
  console.error('\n❌ Build failed:', e);
  process.exit(1);
});
