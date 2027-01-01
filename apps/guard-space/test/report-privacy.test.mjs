import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { validatePreviewRequest } from '../../../packages/guard-core/src/browser.mjs';
import { assertDefaultExportPrivacy, buildExportJson } from '../src/report.mjs';

describe('export privacy', () => {
  it('default export omits ledger fields and prose diagnostics', () => {
    const prBody = `\`\`\`intent
epicon_id: EPICON_C-151_CORE_secret_v1
ledger_id: secret-actor:real-id
scope: core
mode: normal
issued_at: 2026-01-01T00:00:00Z
expires_at: 2026-12-31T00:00:00Z
justification:
  VALUES INVOKED: proprietary reasoning here
  REASONING: secret
  ANCHORS:
    - a
    - b
  BOUNDARIES: b
  COUNTERFACTUAL: c
counterfactuals:
  - revert
\`\`\``;
    const result = validatePreviewRequest({
      prBody,
      changedFiles: ['src/evaluate.py'],
      now: Date.parse('2026-06-01T00:00:00Z'),
    });
    const json = buildExportJson({
      result,
      meta: { generatedAt: Date.now(), policyId: 'p', sourceRevision: 'abc', prBodyBytes: 1, pathCount: 1 },
      detailed: false,
    });
    assertDefaultExportPrivacy(json, false);
    assert.ok(!JSON.stringify(json).includes('secret-actor'));
    assert.ok(!JSON.stringify(json).includes('proprietary reasoning'));
  });

  it('detailed export may include identity fields with warning', () => {
    const result = {
      status: 'PASS',
      prTier: 'EP-2',
      tierRule: 'r',
      scope: 'core',
      expires_at: '2026-12-31T00:00:00Z',
      divergent: [],
      fileTiers: [],
      errors: [],
      warnings: [],
      notices: [],
      epicon_id: 'EPICON_C-151_X',
      ledger_id: 'actor:1',
      intentBlockCount: 1,
    };
    const json = buildExportJson({
      result,
      meta: { generatedAt: 0, policyId: 'p', sourceRevision: 'x', prBodyBytes: 1, pathCount: 1 },
      detailed: true,
    });
    assert.ok(json.privacy_warning);
    assert.equal(json.diagnostics.ledger_id, 'actor:1');
  });
});