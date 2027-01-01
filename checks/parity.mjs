#!/usr/bin/env node
/**
 * Compare Node Action validation vs browser preview entry (excluding justification_hash).
 * Usage: node checks/parity.mjs /absolute/path/to/epicon
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = process.argv[2] || join(dirname(fileURLToPath(import.meta.url)), '..');

const { validatePullRequest, DEFAULT_POLICY } = await import(
  join(repoRoot, 'packages/guard-core/src/index.mjs')
);
const { validatePreviewRequest } = await import(
  join(repoRoot, 'packages/guard-core/src/browser.mjs')
);

const FIXTURES_PATH = join(repoRoot, 'test/fixtures/guard-space-parity.json');
/** @type {Array<{ id: string, now: string, prBody: string, paths: string[]|null, changedFilesComplete?: boolean }>} */
const fixtures = JSON.parse(readFileSync(FIXTURES_PATH, 'utf8'));

function stripDigest(r) {
  const { justification_hash, ...rest } = r;
  return rest;
}

function deepEqual(a, b) {
  return JSON.stringify(a) === JSON.stringify(b);
}

let pass = 0;
const failures = [];

for (const fx of fixtures) {
  const now = Date.parse(fx.now);
  const opts = {
    prBody: fx.prBody,
    changedFiles: fx.paths,
    changedFilesComplete: fx.changedFilesComplete ?? true,
    policy: DEFAULT_POLICY,
    now,
  };
  const nodeResult = stripDigest(validatePullRequest(opts));
  const browserResult = stripDigest(validatePreviewRequest(opts));
  if (deepEqual(nodeResult, browserResult)) {
    pass++;
  } else {
    failures.push({ id: fx.id, node: nodeResult, browser: browserResult });
  }
}

console.log(`Parity: ${pass}/${fixtures.length} cases match (digest excluded)`);
if (failures.length) {
  for (const f of failures.slice(0, 5)) {
    console.error(`FAIL ${f.id}`);
    console.error(JSON.stringify({ node: f.node.status, browser: f.browser.status }, null, 2));
  }
  process.exit(1);
}