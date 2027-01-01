import { VALID_SCOPES } from '../../../packages/guard-core/src/browser.mjs';

const STRUCTURED_KEY = /^(epicon_id|ledger_id|scope|mode|issued_at|expires_at|justification|counterfactuals)\s*:/i;

/**
 * Collapse multiline / fence injection in scalar intent fields.
 * @param {string} raw
 */
export function sanitizeScalarField(raw) {
  return String(raw ?? '')
    .replace(/\r\n/g, '\n')
    .replace(/```/g, "'")
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .join(' ')
    .trim();
}

function safeBulletLines(raw) {
  const lines = String(raw ?? '')
    .split('\n')
    .map((l) => sanitizeScalarField(l))
    .filter(Boolean);
  return lines
    .filter((l) => !STRUCTURED_KEY.test(l))
    .map((l) => `    - ${l.replace(/^-+\s*/, '')}`);
}

/**
 * @param {object} f
 * @returns {{ ok: true, inner: string } | { ok: false, message: string }}
 */
export function buildIntentMarkdown(f) {
  const scope = VALID_SCOPES.includes(f.scope) ? f.scope : 'core';
  const epicon_id = sanitizeScalarField(f.epicon_id);
  const ledger_id = sanitizeScalarField(f.ledger_id);
  const issued_at = sanitizeScalarField(f.issued_at);
  const expires_at = sanitizeScalarField(f.expires_at);

  if (!epicon_id) {
    return { ok: false, message: 'epicon_id is required before generating an intent block.' };
  }
  if (!ledger_id) {
    return { ok: false, message: 'ledger_id is required before generating an intent block.' };
  }
  if (!issued_at || !expires_at) {
    return { ok: false, message: 'issued_at and expires_at are required (ISO 8601).' };
  }

  const anchors = safeBulletLines(f.anchors);
  const counter = safeBulletLines(f.counterfactuals).map((l) => l.replace(/^ {4}-/, '  -'));

  const values = sanitizeScalarField(f.values);
  const reasoning = sanitizeScalarField(f.reasoning);
  const boundaries = sanitizeScalarField(f.boundaries);
  const counterfactual = sanitizeScalarField(f.counterfactual);

  const inner = [
    `epicon_id: ${epicon_id}`,
    `ledger_id: ${ledger_id}`,
    `scope: ${scope}`,
    `mode: ${f.mode === 'emergency' ? 'emergency' : 'normal'}`,
    `issued_at: ${issued_at}`,
    `expires_at: ${expires_at}`,
    'justification:',
    `  VALUES INVOKED: ${values}`,
    `  REASONING: ${reasoning}`,
    '  ANCHORS:',
    ...(anchors.length >= 2 ? anchors : ['    - anchor-a', '    - anchor-b']),
    `  BOUNDARIES: ${boundaries}`,
    `  COUNTERFACTUAL: ${counterfactual}`,
    'counterfactuals:',
    ...(counter.length ? counter : ['  - revert']),
  ].join('\n');

  return { ok: true, inner };
}

export function wrapIntentBlock(inner) {
  return `\`\`\`intent\n${inner.trim()}\n\`\`\``;
}

/**
 * @param {string} prBody
 * @param {string} inner
 * @param {'first'|'append'} target
 */
export function mergeIntentIntoBody(prBody, inner, target = 'first') {
  const fence = wrapIntentBlock(inner);
  const re = /```intent\s*\n[\s\S]*?```/;
  if (!re.test(prBody)) {
    const prefix = prBody.trim() ? `${prBody.trim()}\n\n` : '';
    return `${prefix}${fence}`;
  }
  if (target === 'append') {
    return `${prBody.trim()}\n\n${fence}`;
  }
  return prBody.replace(re, () => fence);
}