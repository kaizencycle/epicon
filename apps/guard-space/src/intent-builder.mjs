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

/** One anchor or counterfactual per line — preserve user text, do not inject defaults. */
export function parseBulletLines(raw, { section = 'anchor' } = {}) {
  const lines = String(raw ?? '').split('\n');
  const items = [];
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;
    if (STRUCTURED_KEY.test(line)) {
      if (section === 'anchor') {
        return { ok: false, message: 'Each ANCHOR must be its own line — structured keys belong in the form fields.' };
      }
      continue;
    }
    items.push(line.replace(/^-+\s*/, '').trim());
  }
  return { ok: true, items };
}

function requireNonEmpty(label, value) {
  if (!value) {
    return { ok: false, message: `${label} is required before generating an intent block.` };
  }
  return { ok: true };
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

  for (const check of [
    requireNonEmpty('epicon_id', epicon_id),
    requireNonEmpty('ledger_id', ledger_id),
  ]) {
    if (!check.ok) return check;
  }
  if (!issued_at || !expires_at) {
    return { ok: false, message: 'issued_at and expires_at are required (ISO 8601).' };
  }

  const values = sanitizeScalarField(f.values);
  const reasoning = sanitizeScalarField(f.reasoning);
  const boundaries = sanitizeScalarField(f.boundaries);
  const counterfactual = sanitizeScalarField(f.counterfactual);

  for (const check of [
    requireNonEmpty('VALUES INVOKED', values),
    requireNonEmpty('REASONING', reasoning),
    requireNonEmpty('BOUNDARIES', boundaries),
    requireNonEmpty('COUNTERFACTUAL', counterfactual),
  ]) {
    if (!check.ok) return check;
  }

  const anchorParse = parseBulletLines(f.anchors, { section: 'anchor' });
  if (!anchorParse.ok) return anchorParse;
  if (anchorParse.items.length < 2) {
    return {
      ok: false,
      message: `At least two independent ANCHORS are required (found ${anchorParse.items.length}). The preview will not invent evidence.`,
    };
  }

  const counterParse = parseBulletLines(f.counterfactuals, { section: 'counterfactual' });
  if (!counterParse.ok) return counterParse;
  if (counterParse.items.length < 1) {
    return {
      ok: false,
      message: 'At least one counterfactual line is required. The preview will not invent reversal conditions.',
    };
  }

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
    ...anchorParse.items.map((a) => `    - ${a}`),
    `  BOUNDARIES: ${boundaries}`,
    `  COUNTERFACTUAL: ${counterfactual}`,
    'counterfactuals:',
    ...counterParse.items.map((c) => `  - ${c}`),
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