/**
 * Collect PR changed paths for tier classification (both old and new paths on rename).
 */

const PER_PAGE = 100;

/**
 * @typedef {object} PrFileEvidence
 * @property {string[]} paths
 * @property {boolean} complete
 * @property {number|null} expectedCount
 * @property {number} filesRetrieved
 */

/**
 * @param {Array<{ filename?: string, previous_filename?: string }>} batch
 */
export function pathsFromFileBatch(batch) {
  const paths = new Set();
  for (const f of batch) {
    if (f.filename) paths.add(f.filename);
    if (f.previous_filename) paths.add(f.previous_filename);
  }
  return paths;
}

/**
 * @param {object} opts
 * @param {number} opts.prNumber
 * @param {string} opts.repoFull
 * @param {string} opts.token
 * @param {number|null|undefined} opts.expectedChangedFiles - pull_request.changed_files when present
 * @param {(url: string, init: RequestInit) => Promise<Response>} [opts.fetchImpl]
 * @returns {Promise<PrFileEvidence|null>} null when token missing or unrecoverable API failure
 */
export async function listPullRequestChangedPaths({
  prNumber,
  repoFull,
  token,
  expectedChangedFiles,
  fetchImpl = fetch,
}) {
  if (!token || !repoFull) {
    return null;
  }

  const allPaths = new Set();
  let filesRetrieved = 0;
  let page = 1;

  while (true) {
    const url = `https://api.github.com/repos/${repoFull}/pulls/${prNumber}/files?per_page=${PER_PAGE}&page=${page}`;
    const res = await fetchImpl(url, {
      headers: { authorization: `Bearer ${token}`, accept: 'application/vnd.github+json' },
    });

    if (!res.ok) {
      if (filesRetrieved === 0) {
        return {
          paths: [],
          complete: false,
          expectedCount: expectedChangedFiles ?? null,
          filesRetrieved: 0,
          apiFailed: true,
        };
      }
      return finalizeEvidence(allPaths, expectedChangedFiles, false, filesRetrieved);
    }

    const batch = await res.json();
    if (!Array.isArray(batch) || batch.length === 0) {
      break;
    }

    filesRetrieved += batch.length;
    for (const p of pathsFromFileBatch(batch)) {
      allPaths.add(p);
    }

    if (batch.length < PER_PAGE) {
      return finalizeEvidence(allPaths, expectedChangedFiles, true, filesRetrieved);
    }

    page += 1;
  }

  return finalizeEvidence(allPaths, expectedChangedFiles, true, filesRetrieved);
}

/**
 * Paginate with a safety cap for runaway loops; marks incomplete if cap hit with full page.
 * @internal exposed for tests simulating truncation
 */
export function finalizeEvidence(pathSet, expectedChangedFiles, complete, filesRetrieved = pathSet.size) {
  const paths = [...pathSet];
  let evidenceComplete = complete;

  if (
    expectedChangedFiles != null &&
    Number.isFinite(expectedChangedFiles) &&
    filesRetrieved < expectedChangedFiles
  ) {
    evidenceComplete = false;
  }

  return {
    paths,
    complete: evidenceComplete,
    expectedCount: expectedChangedFiles ?? null,
    filesRetrieved,
  };
}

/**
 * Same as listPullRequestChangedPaths but stops after maxPages (for detecting truncation bugs).
 */
export async function listPullRequestChangedPathsBounded({
  prNumber,
  repoFull,
  token,
  expectedChangedFiles,
  maxPages = 10,
  fetchImpl = fetch,
}) {
  if (!token || !repoFull) {
    return null;
  }

  const allPaths = new Set();
  let filesRetrieved = 0;
  let page = 1;
  let truncated = false;

  while (page <= maxPages) {
    const url = `https://api.github.com/repos/${repoFull}/pulls/${prNumber}/files?per_page=${PER_PAGE}&page=${page}`;
    const res = await fetchImpl(url, {
      headers: { authorization: `Bearer ${token}`, accept: 'application/vnd.github+json' },
    });

    if (!res.ok) {
      if (filesRetrieved === 0) {
        return {
          paths: [],
          complete: false,
          expectedCount: expectedChangedFiles ?? null,
          filesRetrieved: 0,
          apiFailed: true,
        };
      }
      return finalizeEvidence(allPaths, expectedChangedFiles, false, filesRetrieved);
    }

    const batch = await res.json();
    if (!Array.isArray(batch) || batch.length === 0) {
      break;
    }

    filesRetrieved += batch.length;
    for (const p of pathsFromFileBatch(batch)) {
      allPaths.add(p);
    }

    if (batch.length < PER_PAGE) {
      return finalizeEvidence(allPaths, expectedChangedFiles, true, filesRetrieved);
    }

    if (page === maxPages) {
      truncated = true;
      break;
    }
    page += 1;
  }

  return finalizeEvidence(allPaths, expectedChangedFiles, !truncated, filesRetrieved);
}