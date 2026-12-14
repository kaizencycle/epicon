import { parsePolicyJson, resolvePolicyRef, validatePolicyStructure } from '../packages/guard-core/src/policy.mjs';

const withBase = { base: { sha: 'abc123def' } };
const withoutBase = {};

const cases = [
  ['explicit "base", pr.base.sha present', 'base', withBase, 'git', 'abc123def'],
  ['explicit "base", pr.base.sha missing', 'base', withoutBase, 'error', 'MISSING_BASE_SHA'],
  ['explicit "workspace"', 'workspace', withBase, 'workspace', null],
  ['explicit "head" (alias for workspace)', 'head', withBase, 'workspace', null],
  ['omitted input defaults to base, sha present', '', withBase, 'git', 'abc123def'],
  ['omitted input, no pr.base.sha', '', withoutBase, 'error', 'MISSING_BASE_SHA'],
  ['explicit ref/SHA passthrough', 'refs/heads/main', withBase, 'git', 'refs/heads/main'],
];

let pass = 0;
for (const [label, input, pullRequest, expectKind, expectRef] of cases) {
  const got = resolvePolicyRef(input, pullRequest);
  const ok = got.kind === expectKind && (expectRef == null || got.ref === expectRef || got.code === expectRef);
  if (ok) pass++;
  const gotStr = got.kind === 'git' ? `git:${got.ref}` : got.kind === 'error' ? got.code : got.kind;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label.padEnd(42)} -> ${gotStr}${ok ? '' : ` EXPECTED ${expectKind}`}`);
}

const jsonCases = [
  ['valid JSON object', '{"policy_id":"x","EP-1":["docs/**"]}', true],
  ['malformed JSON', '{not valid json', false],
];
for (const [label, raw, expectTruthy] of jsonCases) {
  const got = parsePolicyJson(raw);
  const ok = expectTruthy ? !('error' in got) && validatePolicyStructure(got).length === 0 : 'error' in got;
  if (ok) pass++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label.padEnd(42)} -> ${expectTruthy ? 'valid' : 'invalid'}`);
}

const total = cases.length + jsonCases.length;
console.log(`\n${pass}/${total} policy-ref resolution cases pass`);
process.exit(pass === total ? 0 : 1);