import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { parseIntent } from '../../../packages/guard-core/src/browser.mjs';
import { buildIntentMarkdown, mergeIntentIntoBody } from '../src/intent-builder.mjs';

const baseFields = {
  epicon_id: 'EPICON_C-151_CORE_build_v1',
  ledger_id: 'operator:preview',
  scope: 'core',
  mode: 'normal',
  issued_at: '2026-01-01T00:00:00Z',
  expires_at: '2026-12-31T00:00:00Z',
  values: 'v',
  reasoning: 'r',
  anchors: 'anchor-a\nanchor-b',
  boundaries: 'b',
  counterfactual: 'c',
  counterfactuals: 'revert',
};

describe('intent builder', () => {
  it('preserves dollar signs on merge', () => {
    const built = buildIntentMarkdown({ ...baseFields, reasoning: 'cost is $100 and $& literal' });
    assert.equal(built.ok, true);
    const body = mergeIntentIntoBody('intro\n\n```intent\nold\n```', built.inner);
    assert.ok(body.includes('$100'));
    assert.ok(body.includes('$&'));
    assert.ok(!body.includes('old'));
  });

  it('does not let reasoning inject scope field', () => {
    const built = buildIntentMarkdown({
      ...baseFields,
      reasoning: 'note\nscope: docs',
    });
    assert.equal(built.ok, true);
    const { fields } = parseIntent(built.inner);
    assert.equal(fields.scope, 'core');
  });

  it('rejects missing required builder fields', () => {
    const built = buildIntentMarkdown({ ...baseFields, ledger_id: '' });
    assert.equal(built.ok, false);
  });
});