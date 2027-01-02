/**
 * Default export diagnostics — structured codes only (no echoed user input).
 * Detailed export uses raw engine strings from validatePreviewRequest.
 */

/** @param {string} line */
export function toStructuredDiagnostic(line) {
  const text = String(line ?? '').trim();
  if (!text) {
    return { code: 'EMPTY_DIAGNOSTIC', summary: 'Empty diagnostic (enable detailed export).' };
  }

  if (text.startsWith('Malformed epicon_id')) {
    return {
      code: 'MALFORMED_EPICON_ID',
      summary: 'epicon_id does not match EPICON_C-<cycle>_<SCOPE>_<slug>_v<N>.',
    };
  }
  if (text.startsWith('Invalid scope')) {
    return { code: 'INVALID_SCOPE', summary: 'scope is not an allowed EPICON-02 envelope label.' };
  }
  if (text.startsWith('Unrecognized mode')) {
    return { code: 'UNRECOGNIZED_MODE', summary: 'mode must be normal or emergency.' };
  }
  if (text.startsWith('Malformed mec_citation')) {
    return { code: 'MALFORMED_MEC_CITATION', summary: 'mec_citation does not match the constitutional pattern.' };
  }
  if (text.startsWith('I4 DIVERGENCE')) {
    return {
      code: 'SCOPE_DIVERGENCE',
      summary: 'Changed files fall outside the declared scope envelope (I4).',
    };
  }
  if (/^Only \d+ anchor/.test(text)) {
    return {
      code: 'INSUFFICIENT_ANCHORS',
      summary: 'Fewer than two independent epistemic anchors in justification.',
    };
  }
  if (text.startsWith('Authority window is')) {
    return {
      code: 'LONG_AUTHORITY_WINDOW',
      summary: 'Authority window exceeds recommended duration (non-blocking warning).',
    };
  }
  if (text.startsWith('POLICY TRUST')) {
    return { code: 'POLICY_TRUST', summary: 'Tier policy could not be loaded or verified.' };
  }

  const staticSafe =
    text.startsWith('Missing epicon_id') ||
    text.startsWith('Missing ledger_id') ||
    text.startsWith('Intent uses legacy') ||
    text.startsWith('I3 VIOLATION') ||
    text.startsWith('I5 VIOLATION') ||
    text.startsWith('I6 —') ||
    text.startsWith('Missing counterfactuals') ||
    text.startsWith('mode "standard"') ||
    text.startsWith('epicon_id cycle is C-0');

  if (staticSafe) {
    return { code: 'EPICON_VIOLATION', summary: text };
  }

  return {
    code: 'VALIDATION',
    summary: 'Validation issue (enable detailed export for verbatim diagnostic text).',
  };
}

/**
 * @param {string[]} lines
 * @param {boolean} detailed
 */
export function sanitizeDiagnosticLines(lines, detailed = false) {
  if (detailed) return lines;
  return lines.map((line) => toStructuredDiagnostic(line));
}

/** @deprecated use toStructuredDiagnostic — kept for unit tests of legacy patterns */
export function sanitizeDiagnosticLine(line, detailed = false) {
  if (detailed) return line;
  return toStructuredDiagnostic(line).summary;
}