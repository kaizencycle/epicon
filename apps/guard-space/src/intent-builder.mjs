import { VALID_SCOPES } from '../../../packages/guard-core/src/browser.mjs';

function bulletLines(raw) {
  return raw
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => `  - ${l.replace(/^-+\s*/, '')}`);
}

/**
 * @param {object} f
 * @returns {string} inner intent block (no fences)
 */
export function buildIntentMarkdown(f) {
  const scope = VALID_SCOPES.includes(f.scope) ? f.scope : 'core';
  const anchors = bulletLines(f.anchors || '').map((l) => l.replace(/^  /, '    '));
  const counter = bulletLines(f.counterfactuals || '');

  return [
    `epicon_id: ${f.epicon_id || 'EPICON_C-000_CORE_change_v1'}`,
    `ledger_id: ${f.ledger_id || 'operator:preview'}`,
    `scope: ${scope}`,
    `mode: ${f.mode || 'normal'}`,
    `issued_at: ${f.issued_at || ''}`,
    `expires_at: ${f.expires_at || ''}`,
    'justification:',
    `  VALUES INVOKED: ${f.values || ''}`,
    `  REASONING: ${f.reasoning || ''}`,
    '  ANCHORS:',
    ...(anchors.length ? anchors : ['    - anchor-a', '    - anchor-b']),
    `  BOUNDARIES: ${f.boundaries || ''}`,
    `  COUNTERFACTUAL: ${f.counterfactual || ''}`,
    'counterfactuals:',
    ...(counter.length ? counter : ['  - revert']),
  ].join('\n');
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
  return prBody.replace(re, fence);
}