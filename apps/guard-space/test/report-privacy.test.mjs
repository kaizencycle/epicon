import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { validatePreviewRequest } from '../../../packages/guard-core/src/browser.mjs';
import { sanitizeDiagnosticLine } from '../src/export-sanitize.mjs';
import { assertDefaultExportPrivacy, assertExportExcludes, buildExportJson } from '../src/report.mjs';

const SAMPLE_ID = 'PRIVATE-SAMPLE-ID-7f3a';

describe('export privacy', () => {
  it('sanitizes quoted identifiers in error lines', () => {
    const line = `Malformed epicon_id "${SAMPLE_ID}". Expected EPICON_C-<cycle>_<SCOPE>_<slug>_v<N>.`;
    const out = sanitizeDiagnosticLine(line, false);
    assert.ok(!out.includes(SAMPLE_ID));
    assert.ok(out.includes('[redacted]'));
  });

  it('default export omits ledger fields and echoes of malformed ids', () => {
    const prBody = `\`\`\`intent
epicon_id: ${SAMPLE_ID}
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
    assertExportExcludes(json, [SAMPLE_ID, 'secret-actor', 'proprietary reasoning']);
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
      epicon_id: 'EPICON_C-543_X',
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
    assert.ok(JSON.stringify(json).includes('actor:1'));
  });
});