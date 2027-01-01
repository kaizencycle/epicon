#!/usr/bin/env node
/** Regenerate test/fixtures/guard-space-parity.json */
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

const NOW = '2026-06-15T12:00:00Z';
const ISSUED = '2026-01-01T00:00:00Z';
const EXPIRES = '2026-12-31T00:00:00Z';
const EXPIRED = '2026-01-01T00:00:00Z';
const FUTURE_ISSUED = '2026-12-01T00:00:00Z';

function intent(overrides = '') {
  return `\`\`\`intent
epicon_id: EPICON_C-151_CORE_parity_v1
ledger_id: tester
scope: core
mode: normal
issued_at: ${ISSUED}
expires_at: ${EXPIRES}
justification:
  VALUES INVOKED: parity
  REASONING: parity
  ANCHORS:
    - a
    - b
  BOUNDARIES: parity
  COUNTERFACTUAL: parity
counterfactuals:
  - revert
${overrides}
\`\`\``;
}

const paths = [
  'docs/guide.md',
  'README.md',
  'src/evaluate.py',
  'packages/foo/index.ts',
  'schemas/model.json',
  'docs/specs/decision.md',
  '.github/workflows/eval.yml',
  'mystery/unknown.dat',
  'apps/terminal/route.ts',
  'infra/deploy.yaml',
];

/** @type {Array<{id:string,now:string,prBody:string,paths:string[]|null,changedFilesComplete?:boolean}>} */
const cases = [];

let n = 0;
const add = (id, prBody, paths, extra = {}) => {
  cases.push({ id: id || `case-${++n}`, now: NOW, prBody, paths, ...extra });
};

for (const p of paths) {
  add(`no-intent-${p.replace(/[^\w]+/g, '-')}`, '', [p]);
  add(`valid-${p.replace(/[^\w]+/g, '-')}`, intent(), [p]);
}

add('accept-missing-ep2', '', ['src/evaluate.py']);
add('accept-docs-backfill', 'text', ['docs/guide.md']);
add('accept-valid-core', intent(), ['src/evaluate.py']);
add(
  'accept-expired-ci',
  intent().replace(EXPIRES, EXPIRED).replace('scope: core', 'scope: ci'),
  ['.github/workflows/eval.yml']
);
add('accept-specs-no-intent', 'x', ['docs/specs/decision.md']);
add('accept-readme-unknown', 'x', ['README.md', 'mystery/unknown.dat']);
add('accept-divergence', intent(), ['src/evaluate.py', 'schemas/model.json']);

add('multi-block', `${intent()}\n\n${intent().replace('_v1', '_v2')}`, ['src/evaluate.py']);
add('legacy-author', intent().replace('ledger_id: tester', 'author: legacy-user'), ['src/evaluate.py']);
add('future-issued', intent().replace(ISSUED, FUTURE_ISSUED), ['src/evaluate.py']);
add('single-anchor', intent().replace('    - b\n', ''), ['src/evaluate.py']);
add('empty-body', '', []);
add('null-paths-unclassifiable', intent(), null);
add('incomplete-files', intent(), ['src/evaluate.py'], { changedFilesComplete: false });
add('emergency-mode', intent().replace('mode: normal', 'mode: emergency'), ['src/evaluate.py']);
add('standard-legacy-mode', intent().replace('mode: normal', 'mode: standard'), ['src/evaluate.py']);
add('bad-epicon-id', intent().replace('EPICON_C-151_CORE_parity_v1', 'BAD_ID'), ['src/evaluate.py']);
add('missing-counterfactuals', intent().replace('counterfactuals:\n  - revert\n', ''), ['src/evaluate.py']);

for (const scope of ['docs', 'ci', 'infra', 'specs']) {
  add(
    `scope-${scope}`,
    intent().replace('scope: core', `scope: ${scope}`),
    ['src/evaluate.py', 'docs/guide.md']
  );
}

const mixPaths = [
  ['docs/a.md', 'packages/b/c.ts'],
  ['README.md', 'schemas/x.json'],
  ['src/a.js', '.github/workflows/ci.yml'],
  ['labs/exp/run.mjs', 'sentinels/agent.yml'],
];

for (const [i, ps] of mixPaths.entries()) {
  add(`mix-${i}`, intent(), ps);
  add(`mix-no-intent-${i}`, '', ps);
}

const utcEdges = [
  ['utc-midnight', '2026-06-15T00:00:00Z'],
  ['utc-end-day', '2026-06-15T23:59:59Z'],
];
for (const [id, now] of utcEdges) {
  cases.push({ id, now, prBody: intent(), paths: ['src/evaluate.py'] });
  cases.push({ id: `${id}-expired`, now, prBody: intent().replace(EXPIRES, '2026-06-14T00:00:00Z'), paths: ['src/evaluate.py'] });
}

const weirdText = intent().replace('REASONING: parity', 'REASONING: 路径 · emoji 🛡 · quotes "yes"');
add('unicode-prose', weirdText, ['src/evaluate.py']);
add('workflow-plus-core', intent().replace('scope: core', 'scope: ci'), [
  '.github/workflows/epicon-guard.yml',
  'src/validate.mjs',
]);
add('rename-both-paths', intent(), ['docs/old.md', 'docs/new.md']);
add('long-path', intent(), [`packages/${'a/'.repeat(40)}index.mjs`]);

writeFileSync(join(root, 'test/fixtures/guard-space-parity.json'), JSON.stringify(cases, null, 2) + '\n');
console.log(`Wrote ${cases.length} parity fixtures`);