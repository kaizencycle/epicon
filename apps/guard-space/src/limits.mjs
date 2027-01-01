/** Shared input limits — must match GitHub Action where noted. */

export const MAX_PR_BODY_BYTES = 65536;
export const MAX_PATH_LINES = 1000;
export const MAX_PATH_CHARS = 512;

const PATH_LINE = /^[^\0\n\r\u2028\u2029]+$/;

/**
 * @param {string} rawPaths
 * @returns {{ ok: true, paths: string[] } | { ok: false, message: string }}
 */
export function parseChangedPaths(rawPaths) {
  const trimmed = rawPaths.trim();
  if (!trimmed) {
    return { ok: false, message: 'Enter at least one repository-relative path (one per line).' };
  }
  let lines = rawPaths.split('\n');
  while (lines.length > 0 && lines[lines.length - 1] === '') {
    lines.pop();
  }
  if (lines.length > MAX_PATH_LINES) {
    return {
      ok: false,
      message: `Too many paths (${lines.length}). UI limit is ${MAX_PATH_LINES} lines.`,
    };
  }
  const paths = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.trim() === '') {
      return { ok: false, message: `Line ${i + 1} is blank — remove empty lines or ambiguous whitespace.` };
    }
    if (line !== line.trim()) {
      return {
        ok: false,
        message: `Line ${i + 1} has leading or trailing whitespace — trim paths or paste without spaces.`,
      };
    }
    if (line.length > MAX_PATH_CHARS) {
      return {
        ok: false,
        message: `Line ${i + 1} exceeds ${MAX_PATH_CHARS} characters.`,
      };
    }
    if (!PATH_LINE.test(line)) {
      return { ok: false, message: `Line ${i + 1} contains invalid characters.` };
    }
    paths.push(line);
  }
  return { ok: true, paths };
}

/**
 * @param {string} body
 * @returns {{ ok: true } | { ok: false, message: string }}
 */
export function validatePrBodySize(body) {
  const bytes = new TextEncoder().encode(body).length;
  if (bytes > MAX_PR_BODY_BYTES) {
    return {
      ok: false,
      message: `PR body is ${bytes} UTF-8 bytes — limit is ${MAX_PR_BODY_BYTES} (matches GitHub Action).`,
    };
  }
  return { ok: true };
}

/**
 * Stable fingerprint so UI verdicts cannot be exported for different inputs.
 * @param {string} prBody
 * @param {string} pathsRaw
 */
export function inputFingerprint(prBody, pathsRaw) {
  return `${new TextEncoder().encode(prBody).length}:${prBody}:${pathsRaw}`;
}