import { SCOPE_ENVELOPES } from './intent.mjs';

export function globMatch(pattern, path) {
  if (pattern.endsWith('/**')) return path.startsWith(pattern.slice(0, -2));
  const rx = new RegExp(
    '^' +
      pattern
        .replace(/[.+^${}()|[\]\\]/g, '\\$&')
        .replace(/\*\*/g, '\u0001')
        .replace(/\*/g, '[^/]*')
        .replace(/\u0001/g, '.*') +
      '$'
  );
  return rx.test(path);
}

export function classifyFile(policy, path) {
  for (const tier of ['EP-3', 'EP-2', 'EP-1']) {
    for (const pattern of policy[tier] || []) {
      if (globMatch(pattern, path)) {
        return { tier, rule: `${policy.policy_id || 'default'}:${tier}:${pattern}` };
      }
    }
  }
  return { tier: 'EP-3', rule: `${policy.policy_id || 'default'}:5.2-deny-by-default` };
}

export function inEnvelope(scope, path) {
  const prefixes = SCOPE_ENVELOPES[scope] || [];
  return prefixes.some((p) => path.startsWith(p) || (p.includes('.') && path === p));
}