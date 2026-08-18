#!/usr/bin/env node
// ============================================================================
// build.js — zero-dependency build step for Netlify.
//
// This project is a hand-authored vanilla-JS PWA (no bundler/transpiler
// required), so "build" only needs to:
//   1. Verify the deployable `public/` folder has the required entry files.
//   2. Stamp a fresh cache-busting version into service-worker.js so every
//      deploy invalidates old cached assets on returning devices.
//
// No npm dependencies are required to run this script.
// ============================================================================
const fs = require('fs');
const path = require('path');

const PUBLIC_DIR = path.join(__dirname, 'public');
const SW_PATH = path.join(PUBLIC_DIR, 'service-worker.js');

const REQUIRED = [
  'index.html',
  'manifest.json',
  'service-worker.js',
  'css/styles.css',
  'src/app.js',
];

function fail(msg) {
  console.error('[build] ERROR:', msg);
  process.exit(1);
}

console.log('[build] Checking required public/ files...');
for (const rel of REQUIRED) {
  const p = path.join(PUBLIC_DIR, rel);
  if (!fs.existsSync(p)) fail(`Missing required file: public/${rel}`);
}
console.log('[build] All required files present.');

if (fs.existsSync(SW_PATH)) {
  let sw = fs.readFileSync(SW_PATH, 'utf8');
  const version = 'v' + Date.now();
  if (/const CACHE_VERSION = ['"].*['"];/.test(sw)) {
    sw = sw.replace(/const CACHE_VERSION = ['"].*['"];/, `const CACHE_VERSION = '${version}';`);
    fs.writeFileSync(SW_PATH, sw, 'utf8');
    console.log(`[build] Stamped service worker CACHE_VERSION = ${version}`);
  } else {
    console.warn('[build] Could not find CACHE_VERSION marker in service-worker.js — skipping stamp.');
  }
}

console.log('[build] Build check complete. Netlify will publish the public/ directory as-is.');
