import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  DEFAULT_POLICY,
  resolveEnforcementStatus,
  shouldFailCheck,
  validatePullRequest,
} from '../src/index.mjs';

const minimalIntent = `Text before
\`\`\`intent
epicon_id: EPICON_C-151_CORE_test_v1
ledger_id: tester
scope: docs
mode: normal
issued_at: 2026-01-01T00:00:00Z
expires_at: 2026-12-31T00:00:00Z
justification:
  VALUES INVOKED: test
  REASONING: test
  ANCHORS:
    - a
    - b
  BOUNDARIES: test
  COUNTERFACTUAL: test
counterfactuals:
  - revert
\`\`\``;

describe('enforcement matrix', () => {
  it('EP-3 without intent → FAIL_CLOSED', () => {
    const r = validatePullRequest({ prBody: '', changedFiles: ['schemas/x.json'], policy: DEFAULT_POLICY });
    assert.equal(r.status, 'FAIL_CLOSED');
    assert.equal(r.prTier, 'EP-3');
  });

  it('EP-1 without intent → PASS_WITH_BACKFILL', () => {
    const r = validatePullRequest({ prBody: '', changedFiles: ['docs/a.md'], policy: DEFAULT_POLICY });
    assert.equal(r.status, 'PASS_WITH_BACKFILL');
  });

  it('valid intent on EP-1 path → PASS', () => {
    const r = validatePullRequest({
      prBody: minimalIntent,
      changedFiles: ['docs/a.md'],
      policy: DEFAULT_POLICY,
      now: Date.parse('2026-06-01T00:00:00Z'),
    });
    assert.equal(r.status, 'PASS');
  });

  it('unknown path → EP-3 deny-by-default', () => {
    const r = validatePullRequest({ prBody: '', changedFiles: ['mystery/blob'], policy: DEFAULT_POLICY });
    assert.equal(r.prTier, 'EP-3');
  });

  it('policy trust errors produce FAIL_CLOSED even with valid intent', () => {
    const r = validatePullRequest({
      prBody: minimalIntent,
      changedFiles: ['schemas/x.json'],
      policy: DEFAULT_POLICY,
      now: Date.parse('2026-06-01T00:00:00Z'),
    });
    r.errors.unshift('POLICY TRUST — Authentication failed (403) loading policy at ref abc.');
    r.status = resolveEnforcementStatus({ errors: r.errors, prTier: r.prTier });
    assert.equal(r.status, 'FAIL_CLOSED');
    assert.equal(shouldFailCheck(r, 'enforce'), true);
  });

  it('warn mode does not fail check helper', () => {
    const r = validatePullRequest({ prBody: '', changedFiles: ['schemas/x.json'], policy: DEFAULT_POLICY });
    assert.equal(shouldFailCheck(r, 'warn'), false);
    assert.equal(shouldFailCheck(r, 'enforce'), true);
  });
});