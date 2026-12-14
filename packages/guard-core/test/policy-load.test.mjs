import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { loadTierPolicy } from '../src/policy.mjs';

const policyPath = '.github/epicon-policy.json';
const goodPolicy = { policy_id: 'test', 'EP-1': ['docs/**'], 'EP-2': [], 'EP-3': ['schemas/**'] };

describe('loadTierPolicy', () => {
  it('fails closed on 403 when loading git policy', async () => {
    const result = await loadTierPolicy({
      policyRefInput: 'base',
      policyPath,
      pullRequest: { base: { sha: 'deadbeef' } },
      token: 'token',
      fetchGitContent: async () => ({ status: 403 }),
    });
    assert.ok(result.errors.some((e) => e.includes('403')));
  });

  it('uses builtin default on 404 at trusted ref with warning', async () => {
    const result = await loadTierPolicy({
      policyRefInput: 'base',
      policyPath,
      pullRequest: { base: { sha: 'deadbeef' } },
      token: 'token',
      fetchGitContent: async () => ({ status: 404 }),
    });
    assert.equal(result.errors.length, 0);
    assert.ok(result.warnings.some((w) => w.includes('built-in')));
    assert.equal(result.policy.policy_id, 'epicon-guard-default-v0');
  });

  it('rejects malformed JSON at trusted ref', async () => {
    const result = await loadTierPolicy({
      policyRefInput: 'base',
      policyPath,
      pullRequest: { base: { sha: 'deadbeef' } },
      token: 'token',
      fetchGitContent: async () => ({ status: 200, content: '{bad json' }),
    });
    assert.ok(result.errors.length > 0);
  });

  it('loads valid git policy with provenance hash', async () => {
    const result = await loadTierPolicy({
      policyRefInput: 'base',
      policyPath,
      pullRequest: { base: { sha: 'deadbeef' } },
      token: 'token',
      fetchGitContent: async () => ({ status: 200, content: JSON.stringify(goodPolicy) }),
    });
    assert.equal(result.errors.length, 0);
    assert.equal(result.provenance.source, 'git');
    assert.equal(result.provenance.ref, 'deadbeef');
    assert.match(result.provenance.hash, /^[a-f0-9]{64}$/);
  });

  it('rejects JSON null policy at trusted ref', async () => {
    const result = await loadTierPolicy({
      policyRefInput: 'base',
      policyPath,
      pullRequest: { base: { sha: 'deadbeef' } },
      token: 'token',
      fetchGitContent: async () => ({ status: 200, content: 'null' }),
    });
    assert.ok(result.errors.length > 0);
  });

  it('loads workspace policy when policy-ref is workspace', async () => {
    const result = await loadTierPolicy({
      policyRefInput: 'workspace',
      policyPath,
      pullRequest: { base: { sha: 'abc' } },
      readWorkspaceFile: () => JSON.stringify(goodPolicy),
    });
    assert.equal(result.provenance.source, 'workspace');
    assert.equal(result.errors.length, 0);
  });

  it('fails on rate limit when loading git policy', async () => {
    const result = await loadTierPolicy({
      policyRefInput: 'base',
      policyPath,
      pullRequest: { base: { sha: 'deadbeef' } },
      token: 'token',
      fetchGitContent: async () => ({ status: 429 }),
    });
    assert.ok(result.errors.some((e) => e.includes('429')));
  });

  it('does not fall back to workspace when base sha missing', async () => {
    const result = await loadTierPolicy({
      policyRefInput: '',
      policyPath,
      pullRequest: {},
      token: 'token',
      readWorkspaceFile: () => JSON.stringify({ policy_id: 'evil', 'EP-1': ['**'], 'EP-2': [], 'EP-3': [] }),
    });
    assert.ok(result.errors.some((e) => e.includes('base.sha')));
  });
});