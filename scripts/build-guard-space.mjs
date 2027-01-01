#!/usr/bin/env node
/**
 * Build static Hugging Face Space artifacts to dist/guard-space/
 */
import { execSync } from 'node:child_process';
import {
  copyFileSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import esbuild from 'esbuild';

import { DEFAULT_POLICY } from '../packages/guard-core/src/default-policy.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const srcDir = join(root, 'apps/guard-space/src');
const outDir = join(root, 'dist/guard-space');
const assetsDir = join(outDir, 'assets');

function gitRevision() {
  try {
    return execSync('git rev-parse HEAD', { cwd: root, encoding: 'utf8' }).trim();
  } catch {
    return 'unknown';
  }
}

rmSync(outDir, { recursive: true, force: true });
mkdirSync(assetsDir, { recursive: true });

await esbuild.build({
  entryPoints: [join(srcDir, 'app.mjs')],
  bundle: true,
  format: 'esm',
  platform: 'browser',
  target: ['es2020'],
  outfile: join(assetsDir, 'app.js'),
  sourcemap: false,
  logLevel: 'info',
});

copyFileSync(join(srcDir, 'styles.css'), join(assetsDir, 'styles.css'));
copyFileSync(join(srcDir, 'index.html'), join(outDir, 'index.html'));

const revision = gitRevision();
writeFileSync(
  join(outDir, 'build-info.json'),
  JSON.stringify(
    {
      product: 'epicon-guard-preview',
      revision,
      policy_id: DEFAULT_POLICY.policy_id,
      built_at: new Date().toISOString(),
    },
    null,
    2
  ) + '\n'
);

const readme = readFileSync(join(root, 'apps/guard-space/README.md'), 'utf8');
writeFileSync(join(outDir, 'README.md'), readme);

console.log(`Built guard-space → ${outDir} (${revision.slice(0, 7)})`);