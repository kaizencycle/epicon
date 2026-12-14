import { classifyFile, DEFAULT_POLICY } from '../packages/guard-core/src/index.mjs';

const cases = [
  ['docs/handbook/intro.md', 'EP-1'],
  ['README.md', 'EP-1'],
  ['packages/mec-parser/src/index.ts', 'EP-2'],
  ['apps/terminal/api/attest.ts', 'EP-2'],
  ['docs/epicon/EPICON-02.md', 'EP-3'],
  ['schemas/epicon_constitutional_v1.schema.json', 'EP-3'],
  ['.github/workflows/deploy.yml', 'EP-3'],
  ['CODEOWNERS', 'EP-3'],
  ['journals/cycles/C-367.json', 'EP-3'],
  ['random/mystery/thing.bin', 'EP-3'],
  ['docs/specs/MEC_SPEC_v0.1.md', 'EP-3'],
];

let pass = 0;
for (const [path, expect] of cases) {
  const { tier, rule } = classifyFile(DEFAULT_POLICY, path);
  const ok = tier === expect;
  if (ok) pass++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${path.padEnd(48)} -> ${tier} (${rule})${ok ? '' : ` EXPECTED ${expect}`}`);
}
console.log(`\n${pass}/${cases.length} classification cases pass`);
process.exit(pass === cases.length ? 0 : 1);