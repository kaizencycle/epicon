import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  extractIntentBlocks,
  parseIntent,
  validatePreviewRequest,
} from '../../../packages/guard-core/src/browser.mjs';
import {
  buildIntentMarkdown,
  mergeIntentIntoBody,
  normalizeBulletEntry,
  parseBulletLines,
  wrapIntentBlock,
} from '../src/intent-builder.mjs';

const baseFields = {
  epicon_id: 'EPICON_C-543_CORE_build_v1',
  ledger_id: 'operator:preview',
  scope: 'core',
  mode: 'normal',
  issued_at: '2026-01-01T00:00:00Z',
  expires_at: '2026-12-31T00:00:00Z',
  values: 'values text',
  reasoning: 'reasoning text',
  anchors: 'genuine anchor one\ngenuine anchor two',
  boundaries: 'boundaries text',
  counterfactual: 'counterfactual text',
  counterfactuals: 'revert if wrong',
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
      reasoning: 'note scope: docs end',
    });
    assert.equal(built.ok, true);
    const { fields } = parseIntent(built.inner);
    assert.equal(fields.scope, 'core');
  });

  it('rejects missing required builder fields', () => {
    const built = buildIntentMarkdown({ ...baseFields, ledger_id: '' });
    assert.equal(built.ok, false);
  });

  it('rejects fewer than two anchors without inventing evidence', () => {
    const built = buildIntentMarkdown({ ...baseFields, anchors: 'only-one-genuine-anchor' });
    assert.equal(built.ok, false);
    assert.match(built.message, /two non-empty ANCHORS/);
  });

  it('rejects dash-only and empty bullet evidence', () => {
    assert.equal(normalizeBulletEntry('-'), '');
    const dashOnly = parseBulletLines('-\n--\n   -   ', { section: 'anchor' });
    assert.equal(dashOnly.ok, false);
    const twoDashes = buildIntentMarkdown({ ...baseFields, anchors: '-\n-' });
    assert.equal(twoDashes.ok, false);
    const oneRealOneDash = buildIntentMarkdown({ ...baseFields, anchors: 'real anchor\n-' });
    assert.equal(oneRealOneDash.ok, false);
  });

  it('retains user anchors verbatim in generated block', () => {
    const built = buildIntentMarkdown({
      ...baseFields,
      anchors: 'first genuine anchor\nsecond genuine anchor',
    });
    assert.equal(built.ok, true);
    assert.ok(built.inner.includes('first genuine anchor'));
    assert.ok(built.inner.includes('second genuine anchor'));
    assert.ok(!built.inner.includes('anchor-a'));
  });

  it('rejects markdown fences inside evidence lists', () => {
    const fences = buildIntentMarkdown({
      ...baseFields,
      anchors: 'good anchor one\n```intent\nevidence: truncated',
    });
    assert.equal(fences.ok, false);
    assert.match(fences.message, /fences/);
  });

  it('round-trips through canonical parser with exactly one intent block', () => {
    const built = buildIntentMarkdown(baseFields);
    assert.equal(built.ok, true);
    const blocks = extractIntentBlocks(wrapIntentBlock(built.inner));
    assert.equal(blocks.length, 1);
    const { justification, counterfactuals } = parseIntent(blocks[0]);
    assert.equal(justification.ANCHORS_LIST?.length, 2);
    assert.equal(counterfactuals.length, 1);
  });

  it('rejects empty counterfactual list without synthetic default', () => {
    const built = buildIntentMarkdown({ ...baseFields, counterfactuals: '' });
    assert.equal(built.ok, false);
  });

  it('builder refuses to compile a one-anchor declaration', () => {
    const built = buildIntentMarkdown({ ...baseFields, anchors: 'lone anchor\n' });
    assert.equal(built.ok, false);
  });

  it('engine warns on one anchor but builder never fabricates a second', () => {
    const manual = wrapIntentBlock(`epicon_id: ${baseFields.epicon_id}
ledger_id: ${baseFields.ledger_id}
scope: core
mode: normal
issued_at: ${baseFields.issued_at}
expires_at: ${baseFields.expires_at}
justification:
  VALUES INVOKED: x
  REASONING: x
  ANCHORS:
    - lone-real-anchor
  BOUNDARIES: x
  COUNTERFACTUAL: x
counterfactuals:
  - revert`);
    const r = validatePreviewRequest({
      prBody: manual,
      changedFiles: ['src/evaluate.py'],
      now: Date.parse('2026-06-01T00:00:00Z'),
    });
    assert.ok(r.warnings.some((w) => w.includes('Only 1 anchor')));
    assert.equal(buildIntentMarkdown({ ...baseFields, anchors: 'lone-real-anchor' }).ok, false);
  });
});