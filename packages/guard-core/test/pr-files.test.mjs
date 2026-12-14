import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  finalizeEvidence,
  listPullRequestChangedPaths,
  listPullRequestChangedPathsBounded,
  pathsFromFileBatch,
} from '../src/pr-files.mjs';
import { classifyFile, DEFAULT_POLICY, validatePullRequest } from '../src/index.mjs';

describe('pathsFromFileBatch', () => {
  it('includes previous_filename on rename', () => {
    const paths = pathsFromFileBatch([
      { filename: 'docs/new-name.md', previous_filename: '.github/workflows/deploy.yml' },
    ]);
    assert.deepEqual([...paths].sort(), ['.github/workflows/deploy.yml', 'docs/new-name.md']);
  });
});

describe('rename classification', () => {
  it('classifies old workflow path as EP-3 when renamed to docs', () => {
    const paths = pathsFromFileBatch([
      { filename: 'docs/readme.md', previous_filename: '.github/workflows/ci.yml' },
    ]);
    let max = 'EP-1';
    const order = { 'EP-1': 1, 'EP-2': 2, 'EP-3': 3 };
    for (const p of paths) {
      const { tier } = classifyFile(DEFAULT_POLICY, p);
      if (order[tier] > order[max]) max = tier;
    }
    assert.equal(max, 'EP-3');
  });
});

describe('file evidence completeness', () => {
  it('marks incomplete when expected changed_files exceeds retrieved pages', async () => {
    const batches = Array.from({ length: 10 }, () =>
      Array.from({ length: 100 }, (_, i) => ({ filename: `f${i}.txt` }))
    );
    let call = 0;
    const evidence = await listPullRequestChangedPathsBounded({
      prNumber: 1,
      repoFull: 'o/r',
      token: 't',
      expectedChangedFiles: 1500,
      maxPages: 10,
      fetchImpl: async () => {
        const body = batches[call] ?? [];
        call += 1;
        return { ok: true, async json() { return body; } };
      },
    });
    assert.equal(evidence.complete, false);
  });

  it('finalizeEvidence compares file counts not path counts', () => {
    const set = new Set(['a', 'b', 'c']);
    const ev = finalizeEvidence(set, 2, true, 2);
    assert.equal(ev.complete, true);
    const ev2 = finalizeEvidence(set, 5, true, 3);
    assert.equal(ev2.complete, false);
  });
});

describe('listPullRequestChangedPaths pagination', () => {
  it('paginates until a short final page', async () => {
    let page = 0;
    const evidence = await listPullRequestChangedPaths({
      prNumber: 2,
      repoFull: 'o/r',
      token: 't',
      fetchImpl: async () => {
        page += 1;
        const batch =
          page === 1
            ? Array.from({ length: 100 }, (_, i) => ({ filename: `a/${i}.md` }))
            : [{ filename: 'b/last.md' }];
        return { ok: true, async json() { return batch; } };
      },
    });
    assert.equal(evidence.complete, true);
    assert.equal(evidence.filesRetrieved, 101);
  });
});

describe('listPullRequestChangedPaths API failure', () => {
  it('returns apiFailed evidence instead of null when token present', async () => {
    const evidence = await listPullRequestChangedPaths({
      prNumber: 1,
      repoFull: 'o/r',
      token: 't',
      fetchImpl: async () => ({ ok: false, status: 500, async json() { return []; } }),
    });
    assert.equal(evidence.apiFailed, true);
    assert.equal(evidence.complete, false);
  });
});

describe('validatePullRequest incomplete files', () => {
  it('cannot PASS when changedFilesComplete is false', () => {
    const r = validatePullRequest({
      prBody: '',
      changedFiles: ['README.md'],
      changedFilesComplete: false,
      policy: DEFAULT_POLICY,
    });
    assert.notEqual(r.status, 'PASS');
    assert.notEqual(r.status, 'PASS_WITH_BACKFILL');
  });
});