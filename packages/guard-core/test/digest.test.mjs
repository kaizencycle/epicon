import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { validatePullRequest } from '../src/index.mjs';
import { validatePreviewRequest } from '../src/browser.mjs';
import { justificationHash } from '../src/immutability.mjs';

const minimalIntent = `\`\`\`intent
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

describe('intent digest', () => {
  it('Node path emits SHA-256 justification_hash', () => {
    const r = validatePullRequest({
      prBody: minimalIntent,
      changedFiles: ['docs/a.md'],
      now: Date.parse('2026-06-01T00:00:00Z'),
    });
    assert.match(r.justification_hash, /^[a-f0-9]{64}$/);
    assert.equal(r.justification_hash, justificationHash(minimalIntent.match(/```intent\n([\s\S]*?)```/)[1]));
  });

  it('browser preview omits digest', () => {
    const r = validatePreviewRequest({
      prBody: minimalIntent,
      changedFiles: ['docs/a.md'],
      now: Date.parse('2026-06-01T00:00:00Z'),
    });
    assert.equal(r.justification_hash, '');
  });
});