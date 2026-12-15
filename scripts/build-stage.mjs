// Assembles the .zcode-site/stage directory for the Urban Cart live preview:
// the real compiled server + a preview client build + an embedded PostgreSQL.
// Nothing secret is ever packaged (no .env, no API keys).
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const STAGE = path.join(ROOT, '.zcode-site/stage');

function sh(command, args, env = {}, cwd = ROOT) {
  console.log(`$ ${command} ${args.join(' ')}`);
  const result = spawnSync(command, args, {
    cwd,
    stdio: 'inherit',
    env: { ...process.env, ...env },
  });
  if (result.status !== 0) {
    console.error(`Command failed: ${command} ${args.join(' ')}`);
    process.exit(1);
  }
}

// 1 — fresh stage
fs.rmSync(STAGE, { recursive: true, force: true });
fs.mkdirSync(path.join(STAGE, 'scripts'), { recursive: true });

// 2 — build the client in preview mode (same-origin auth) and the server
sh('npm', ['run', 'build'], { VITE_SUPABASE_URL: 'self', VITE_SUPABASE_ANON_KEY: 'demo-anon-key' });

// 3 — copy what runs
fs.cpSync(path.join(ROOT, 'server/dist'), path.join(STAGE, 'server/dist'), { recursive: true });
fs.cpSync(path.join(ROOT, 'client/dist'), path.join(STAGE, 'client/dist'), { recursive: true });
fs.mkdirSync(path.join(STAGE, 'supabase'), { recursive: true });
fs.cpSync(path.join(ROOT, 'supabase/migrations'), path.join(STAGE, 'supabase/migrations'), {
  recursive: true,
});
fs.cpSync(path.join(ROOT, 'scripts/preview-init.mjs'), path.join(STAGE, 'scripts/preview-init.mjs'));

// 4 — runtime dependencies (linux x86-64; this sandbox matches the cloud)
fs.writeFileSync(
  path.join(STAGE, 'package.json'),
  JSON.stringify(
    {
      name: 'urban-cart-preview',
      version: '1.0.0',
      private: true,
      type: 'module',
      dependencies: {
        '@google/genai': '^3.9.0',
        '@supabase/supabase-js': '^2.120.0',
        cors: '^2.8.6',
        'embedded-postgres': '19.0.0-beta.20',
        express: '^5.3.0',
        'express-rate-limit': '^8.7.6',
        helmet: '^9.0.0',
        pg: '^8.23.1',
        zod: '^4.6.7',
      },
    },
    null,
    2,
  ),
  'utf8',
);
sh('npm', ['install', '--omit=dev', '--no-audit', '--no-fund'], {}, STAGE);

// The @embedded-postgres npm package flattens ICU symlinks into three 26 MB
// real files — over the 25 MB per-file package limit. Ship the ICU data
// gzipped instead (start.sh unpacks it into $DATA_DIR and exposes it via
// LD_LIBRARY_PATH).
import { gzipSync } from 'node:zlib';
const icuDir = path.join(STAGE, 'node_modules/@embedded-postgres/linux-x64/native/lib');
const icuSource = fs.existsSync(path.join(icuDir, 'libicudata.so.60.2'))
  ? path.join(icuDir, 'libicudata.so.60.2') // the real file; .so and .so.60 are links
  : path.join(icuDir, 'libicudata.so.60');
fs.mkdirSync(path.join(STAGE, 'extra-libs'), { recursive: true });
fs.writeFileSync(
  path.join(STAGE, 'extra-libs/libicudata.so.60.gz'),
  gzipSync(fs.readFileSync(icuSource), { level: 9 }),
);
for (const extra of ['libicudata.so', 'libicudata.so.60', 'libicudata.so.60.2']) {
  fs.rmSync(path.join(icuDir, extra), { force: true });
}

// 5 — start.sh (LF, foreground server on 0.0.0.0:3000)
const startSh = [
  '#!/usr/bin/env bash',
  '# Urban Cart live preview — boots the embedded database, then the app.',
  'set -e',
  'cd "$(dirname "$0")"',
  '',
  'export NODE_ENV=production',
  'export PORT="${PORT:-3000}"',
  'export DATABASE_URL="postgresql://postgres@127.0.0.1:5432/postgres"',
  'export SUPABASE_URL="http://127.0.0.1:${PORT}"',
  'export SUPABASE_ANON_KEY="demo-anon-key"',
  'export DEMO_AUTH=true',
  'export CLIENT_URL="http://localhost:5173"',
  'export LOG_REQUESTS=false',
  '',
  'export DATA_DIR="${DATA_DIR:-/data}"',
  'if ! mkdir -p "$DATA_DIR" 2>/dev/null; then',
  '  export DATA_DIR="$PWD/.data"',
  '  mkdir -p "$DATA_DIR"',
  'fi',
  '',
  '# The 26 MB ICU data library exceeds the package 25 MB per-file limit, so it',
  '# ships gzipped and is unpacked into $DATA_DIR at boot; postgres finds it',
  '# via LD_LIBRARY_PATH.',
  'export LD_LIBRARY_PATH="$DATA_DIR/libs:${LD_LIBRARY_PATH:-}"',
  'mkdir -p "$DATA_DIR/libs"',
  'if [ ! -f "$DATA_DIR/libs/libicudata.so.60" ]; then',
  '  gunzip -c extra-libs/libicudata.so.60.gz > "$DATA_DIR/libs/libicudata.so.60"',
  'fi',
  '',
  'node scripts/preview-init.mjs',
  'exec node server/dist/index.js',
  '',
].join('\n');
fs.writeFileSync(path.join(STAGE, 'start.sh'), startSh, { encoding: 'utf8', mode: 0o755 });

// 6 — report
const files = [];
const walk = (dir) => {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else files.push(full);
  }
};
walk(STAGE);
const totalMb = (
  files.reduce((sum, file) => sum + fs.statSync(file).size, 0) / 1024 / 1024
).toFixed(1);
console.log(`\nStage ready: ${files.length} files, ${totalMb} MB at ${STAGE}`);
