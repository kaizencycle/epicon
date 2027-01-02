import {
  VALID_SCOPES,
  extractIntentBlocks,
  parseIntent,
} from '../../../packages/guard-core/src/browser.mjs';

const STRUCTURED_KEY = /^(epicon_id|ledger_id|scope|mode|issued_at|expires_at|justification|counterfactuals)\s*:/i;
const FENCE = /```/;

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

/**
 * Normalize a bullet line: strip list markers and surrounding whitespace.
 * @param {string} rawLine
 */
export function normalizeBulletEntry(rawLine) {
  return String(rawLine ?? '')
    .trim()
    .replace(/^-+\s*/, '')
    .trim();
}

/** @param {string} normalized */
export function isMeaningfulBullet(normalized) {
  if (!normalized) return false;
  if (/^-+$/.test(normalized)) return false;
  return true;
}

/** One anchor or counterfactual per line — preserve user text, do not inject defaults. */
export function parseBulletLines(raw, { section = 'anchor' } = {}) {
  const body = String(raw ?? '');
  if (FENCE.test(body)) {
    return {
      ok: false,
      message:
        'Markdown code fences (```) are not allowed in evidence lists — they break the surrounding intent block.',
    };
  }

  const lines = body.split('\n');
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
    const normalized = normalizeBulletEntry(line);
    if (!isMeaningfulBullet(normalized)) {
      return {
        ok: false,
        message: 'Empty or dash-only bullet lines are not valid evidence — provide substantive text.',
      };
    }
    items.push(normalized);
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
 * @param {string} inner
 * @param {object} expected
 */
export function verifyIntentRoundTrip(inner, expected) {
  const blocks = extractIntentBlocks(wrapIntentBlock(inner));
  if (blocks.length !== 1) {
    return {
      ok: false,
      message: `Generated declaration must produce exactly one intent block (found ${blocks.length}).`,
    };
  }
  const parsed = parseIntent(blocks[0]);
  const anchors = parsed.justification.ANCHORS_LIST ?? [];
  if (anchors.length < 2) {
    return {
      ok: false,
      message: 'Parser round-trip failed — ANCHORS were truncated. Remove fences or structured keys from evidence.',
    };
  }
  if (parsed.counterfactuals.length < 1) {
    return { ok: false, message: 'Parser round-trip failed — counterfactuals were truncated.' };
  }
  if (parsed.fields.epicon_id !== expected.epicon_id) {
    return { ok: false, message: 'Parser round-trip failed — epicon_id mismatch.' };
  }
  if (parsed.fields.ledger_id !== expected.ledger_id) {
    return { ok: false, message: 'Parser round-trip failed — ledger_id mismatch.' };
  }
  for (let i = 0; i < expected.anchors.length; i++) {
    if (anchors[i] !== expected.anchors[i]) {
      return { ok: false, message: 'Parser round-trip failed — anchor text mismatch.' };
    }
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
      message: `At least two non-empty ANCHORS are required (found ${anchorParse.items.length}). The preview will not invent evidence.`,
    };
  }

  const counterParse = parseBulletLines(f.counterfactuals, { section: 'counterfactual' });
  if (!counterParse.ok) return counterParse;
  if (counterParse.items.length < 1) {
    return {
      ok: false,
      message: 'At least one non-empty counterfactual line is required. The preview will not invent reversal conditions.',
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

  const roundTrip = verifyIntentRoundTrip(inner, {
    epicon_id,
    ledger_id,
    anchors: anchorParse.items,
  });
  if (!roundTrip.ok) return roundTrip;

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