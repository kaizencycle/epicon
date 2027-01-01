import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { validatePullRequest } from '../../../packages/guard-core/src/index.mjs';
import { validatePreviewRequest as browserValidate } from '../../../packages/guard-core/src/browser.mjs';

const NOW = Date.parse('2026-06-15T12:00:00Z');

const validCore = `\`\`\`intent
epicon_id: EPICON_C-151_CORE_eval_v1
ledger_id: tester
scope: core
mode: normal
issued_at: 2026-01-01T00:00:00Z
expires_at: 2026-12-31T00:00:00Z
justification:
  VALUES INVOKED: v
  REASONING: v
  ANCHORS:
    - a
    - b
  BOUNDARIES: v
  COUNTERFACTUAL: v
counterfactuals:
  - revert
\`\`\``;

function expectStatus(prBody, paths, status, tier) {
  const r = validatePullRequest({ prBody, changedFiles: paths, now: NOW });
  assert.equal(r.status, status, `status for ${status}`);
  assert.equal(r.prTier, tier, `tier for ${tier}`);
  const b = browserValidate({ prBody, changedFiles: paths, now: NOW });
  assert.equal(b.status, r.status);
  assert.equal(b.prTier, r.prTier);
}

describe('acceptance matrix', () => {
  it('valid core + src/evaluate.py → EP-2 PASS', () => {
    expectStatus(validCore, ['src/evaluate.py'], 'PASS', 'EP-2');
  });

  it('docs/guide.md no block → EP-1 PASS_WITH_BACKFILL', () => {
    expectStatus('summary', ['docs/guide.md'], 'PASS_WITH_BACKFILL', 'EP-1');
  });

  it('src/evaluate.py no block → EP-2 QUARANTINE', () => {
    expectStatus('', ['src/evaluate.py'], 'QUARANTINE', 'EP-2');
  });

  it('expired CI + workflow → EP-3 FAIL_CLOSED', () => {
    const body = validCore
      .replace('scope: core', 'scope: ci')
      .replace('2026-12-31T00:00:00Z', '2026-01-01T00:00:00Z');
    expectStatus(body, ['.github/workflows/eval.yml'], 'FAIL_CLOSED', 'EP-3');
  });

  it('docs/specs/decision.md without intent → EP-3 FAIL_CLOSED', () => {
    expectStatus('', ['docs/specs/decision.md'], 'FAIL_CLOSED', 'EP-3');
  });

  it('README + unknown without intent → EP-3 FAIL_CLOSED', () => {
    expectStatus('', ['README.md', 'mystery/unknown.dat'], 'FAIL_CLOSED', 'EP-3');
  });

  it('valid core + schemas/model.json → EP-3 PASS with divergence warning', () => {
    const r = validatePullRequest({
      prBody: validCore,
      changedFiles: ['src/evaluate.py', 'schemas/model.json'],
      now: NOW,
    });
    assert.equal(r.status, 'PASS');
    assert.equal(r.prTier, 'EP-3');
    assert.ok(r.divergent.includes('schemas/model.json'));
    assert.ok(r.warnings.some((w) => w.includes('I4 DIVERGENCE')));
  });
});