/** Redact user-supplied identifiers echoed through engine diagnostics (default export only). */

const EPICON_ID_PATTERN = /EPICON_C-\d+_[A-Za-z0-9._-]+/gi;

/**
 * @param {string} line
 * @param {boolean} detailed
 */
export function sanitizeDiagnosticLine(line, detailed = false) {
  if (detailed || !line) return line;
  let out = line.replace(EPICON_ID_PATTERN, '[redacted-epicon_id]');
  out = out.replace(/"([^"]+)"/g, (full, inner) => {
    if (!inner) return full;
    return '"[redacted]"';
  });
  return out;
}

/**
 * @param {string[]} lines
 * @param {boolean} detailed
 */
export function sanitizeDiagnosticLines(lines, detailed = false) {
  if (detailed) return lines;
  return lines.map((line) => sanitizeDiagnosticLine(line, detailed));
}