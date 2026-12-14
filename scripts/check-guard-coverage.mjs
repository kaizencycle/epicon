#!/usr/bin/env node
/**
 * Fail CI when guard-core security path branch coverage drops below threshold.
 * Run from repo root: node scripts/check-guard-coverage.mjs
 */
import { spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const pkgDir = join(root, 'packages/guard-core');

const THRESHOLDS = {
  'index.mjs': { branch: 80 },
  'policy.mjs': { branch: 65 },
  'pr-files.mjs': { branch: 55 },
  'intent.mjs': { branch: 85 },
};

const testDir = join(pkgDir, 'test');
const testFiles = readdirSync(testDir)
  .filter((name) => name.endsWith('.test.mjs'))
  .sort()
  .map((name) => join('test', name));

if (testFiles.length === 0) {
  console.error(`Guard coverage gate failed: no *.test.mjs files in ${testDir}`);
  process.exit(1);
}

const run = spawnSync(
  process.execPath,
  ['--test', '--experimental-test-coverage', ...testFiles],
  { cwd: pkgDir, encoding: 'utf8' }
);

const out = `${run.stdout}\n${run.stderr}`;
if (run.status !== 0) {
  console.error(out);
  process.exit(run.status ?? 1);
}

const failures = [];
for (const [file, { branch }] of Object.entries(THRESHOLDS)) {
  const re = new RegExp(`${file.replace('.', '\\.')}\\s*\\|\\s*[\\d.]+\\s*\\|\\s*([\\d.]+)`);
  const m = out.match(re);
  if (!m) {
    failures.push(`Could not parse coverage row for ${file}`);
    continue;
  }
  const got = Number(m[1]);
  if (got < branch) {
    failures.push(`${file} branch coverage ${got}% < required ${branch}%`);
  } else {
    console.log(`OK  ${file} branch ${got}% (min ${branch}%)`);
  }
}

if (failures.length) {
  console.error('\nGuard coverage gate failed:\n' + failures.map((f) => `- ${f}`).join('\n'));
  console.error(out.split('# end of coverage report')[0]);
  process.exit(1);
}

console.log('\nGuard coverage gate passed.');