#!/usr/bin/env node
/**
 * Package dist/guard-space into EPICON-Guard-HF-<short-sha>.zip with checksum.
 */
import { createHash } from 'node:crypto';
import { execSync, spawnSync } from 'node:child_process';
import {
  createReadStream,
  existsSync,
  readdirSync,
  readFileSync,
  statSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { finished } from 'node:stream/promises';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const distDir = join(root, 'dist/guard-space');

if (!existsSync(join(distDir, 'index.html'))) {
  console.error('Run node scripts/build-guard-space.mjs before packaging');
  process.exit(1);
}

const sha = execSync('git rev-parse --short=7 HEAD', { cwd: root, encoding: 'utf8' }).trim();
const zipName = `EPICON-Guard-HF-${sha}.zip`;
const zipPath = join(root, 'dist', zipName);

if (existsSync(zipPath)) {
  unlinkSync(zipPath);
}

const zip = spawnSync('zip', ['-r', zipPath, '.'], { cwd: distDir, encoding: 'utf8' });
if (zip.status !== 0) {
  console.error(zip.stderr || zip.stdout);
  process.exit(1);
}

const manifest = [];
function walk(rel = '') {
  for (const name of readdirSync(join(distDir, rel))) {
    const relPath = rel ? `${rel}/${name}` : name;
    const st = statSync(join(distDir, relPath));
    if (st.isDirectory()) walk(relPath);
    else manifest.push({ path: relPath, bytes: st.size });
  }
}
walk();

const listZip = spawnSync('unzip', ['-Z1', zipPath], { encoding: 'utf8' });
if (listZip.status !== 0) {
  console.error('unzip -Z1 failed', listZip.stderr);
  process.exit(1);
}
const zipEntries = new Set(
  listZip.stdout
    .trim()
    .split('\n')
    .filter(Boolean)
    .map((p) => p.replace(/\\/g, '/'))
    .filter((p) => !p.endsWith('/'))
);
const manifestPaths = new Set(manifest.map((f) => f.path));
const extraInZip = [...zipEntries].filter((p) => !manifestPaths.has(p));
const missingInZip = [...manifestPaths].filter((p) => !zipEntries.has(p));
if (extraInZip.length || missingInZip.length) {
  console.error('Zip contents mismatch with dist/guard-space manifest');
  if (extraInZip.length) console.error('Extra in zip:', extraInZip);
  if (missingInZip.length) console.error('Missing from zip:', missingInZip);
  process.exit(1);
}

const hash = createHash('sha256');
const rs = createReadStream(zipPath);
rs.on('data', (c) => hash.update(c));
await finished(rs);
const digest = hash.digest('hex');

const evidence = {
  artifact: zipName,
  sha256: digest,
  revision: execSync('git rev-parse HEAD', { cwd: root, encoding: 'utf8' }).trim(),
  policy_id: JSON.parse(readFileSync(join(distDir, 'build-info.json'), 'utf8')).policy_id,
  files: manifest,
  created_at: new Date().toISOString(),
  test_commands: [
    'node scripts/build-guard-space.mjs',
    'node checks/parity.mjs',
    'node apps/guard-space/test/acceptance-matrix.test.mjs',
    'node apps/guard-space/test/input-limits.test.mjs',
    'python3 checks/browser.py',
  ],
};

writeFileSync(join(root, 'dist', `${zipName}.sha256`), `${digest}  ${zipName}\n`);
writeFileSync(join(root, 'dist', `${zipName}.manifest.json`), JSON.stringify(evidence, null, 2) + '\n');

console.log(`Packaged ${zipPath}`);
console.log(`SHA256 ${digest}`);
console.log(`Files in Space root: ${manifest.length} (zip verified)`);