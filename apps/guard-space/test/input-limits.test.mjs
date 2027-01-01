import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { parseChangedPaths, validatePrBodySize, MAX_PR_BODY_BYTES } from '../src/limits.mjs';

describe('input limits', () => {
  it('rejects empty path list', () => {
    assert.equal(parseChangedPaths('   ').ok, false);
  });

  it('rejects blank lines', () => {
    assert.equal(parseChangedPaths('a.py\n\nb.py').ok, false);
  });

  it('rejects trimmed path lines', () => {
    assert.equal(parseChangedPaths(' foo.py').ok, false);
  });

  it('accepts valid paths', () => {
    const r = parseChangedPaths('src/a.py\nsrc/b.py');
    assert.equal(r.ok, true);
    assert.deepEqual(r.paths, ['src/a.py', 'src/b.py']);
  });

  it('accepts trailing newline after paths', () => {
    const r = parseChangedPaths('src/evaluate.py\n');
    assert.equal(r.ok, true);
    assert.deepEqual(r.paths, ['src/evaluate.py']);
  });

  it('enforces PR body byte limit', () => {
    const big = 'x'.repeat(MAX_PR_BODY_BYTES + 1);
    assert.equal(validatePrBodySize(big).ok, false);
  });
});