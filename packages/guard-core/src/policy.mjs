import { createHash } from 'node:crypto';

import { DEFAULT_POLICY } from './default-policy.mjs';

/** @typedef {'workspace' | 'git' | 'builtin'} PolicySourceKind */

/**
 * @typedef {object} PolicyProvenance
 * @property {PolicySourceKind} source
 * @property {string} ref
 * @property {string} path
 * @property {string} hash
 * @property {string} policy_id
 */

/**
 * @typedef {object} PolicyLoadResult
 * @property {object} policy
 * @property {PolicyProvenance} provenance
 * @property {string[]} errors
 * @property {string[]} warnings
 */

const TIER_KEYS = ['EP-1', 'EP-2', 'EP-3'];

export function resolvePolicyRef(policyRefInput, pullRequest) {
  const raw = (policyRefInput || '').trim();
  const ref = raw.toLowerCase();
  if (ref === 'workspace' || ref === 'head') return { kind: 'workspace' };
  if (ref === 'base' || !raw) {
    const sha = pullRequest?.base?.sha;
    if (!sha) {
      return { kind: 'error', code: 'MISSING_BASE_SHA' };
    }
    return { kind: 'git', ref: sha };
  }
  return { kind: 'git', ref: raw };
}

export function parsePolicyJson(raw, { sourceLabel = 'policy' } = {}) {
  try {
    const value = JSON.parse(raw);
    if (value === null || typeof value !== 'object' || Array.isArray(value)) {
      return { error: `Policy JSON must be an object (${sourceLabel}).` };
    }
    return value;
  } catch {
    return { error: `Unparseable policy JSON (${sourceLabel}).` };
  }
}

export function validatePolicyStructure(policy) {
  const errors = [];
  if (!policy || typeof policy !== 'object' || Array.isArray(policy)) {
    return ['Policy must be a JSON object with tier glob arrays.'];
  }
  let hasTier = false;
  for (const key of TIER_KEYS) {
    if (policy[key] === undefined) continue;
    hasTier = true;
    if (!Array.isArray(policy[key])) {
      errors.push(`Policy field "${key}" must be an array of glob patterns.`);
      continue;
    }
    for (const entry of policy[key]) {
      if (typeof entry !== 'string') {
        errors.push(`Policy field "${key}" must contain only string globs.`);
        break;
      }
    }
  }
  if (!hasTier) {
    errors.push('Policy must define at least one of EP-1, EP-2, or EP-3.');
  }
  return errors;
}

export function hashPolicyObject(policy) {
  const normalized = JSON.stringify(policy);
  return createHash('sha256').update(normalized).digest('hex');
}

function builtinProvenance(policyPath) {
  return {
    source: 'builtin',
    ref: 'builtin',
    path: policyPath,
    hash: hashPolicyObject(DEFAULT_POLICY),
    policy_id: DEFAULT_POLICY.policy_id,
  };
}

function loadedProvenance({ source, ref, path, policy }) {
  return {
    source,
    ref,
    path,
    hash: hashPolicyObject(policy),
    policy_id: policy.policy_id || 'unnamed',
  };
}

/**
 * Load tier policy for the Action (injectable IO for tests).
 * @param {object} opts
 * @param {string} [opts.policyRefInput]
 * @param {string} opts.policyPath
 * @param {object} [opts.pullRequest]
 * @param {string} [opts.token]
 * @param {(path: string) => string | null} [opts.readWorkspaceFile]
 * @param {(ref: string, path: string) => Promise<{ status: number, content?: string }>} [opts.fetchGitContent]
 */
export async function loadTierPolicy({
  policyRefInput,
  policyPath,
  pullRequest,
  token,
  readWorkspaceFile,
  fetchGitContent,
}) {
  const errors = [];
  const warnings = [];
  const resolved = resolvePolicyRef(policyRefInput, pullRequest);

  if (resolved.kind === 'error') {
    errors.push(
      'POLICY TRUST — Missing pull_request.base.sha; cannot load trusted policy from base ref. ' +
        'Use an explicit policy-ref SHA or fix the workflow event payload — do not fall back to workspace checkout.'
    );
    return { policy: DEFAULT_POLICY, provenance: builtinProvenance(policyPath), errors, warnings };
  }

  if (resolved.kind === 'workspace') {
    const raw = readWorkspaceFile?.(policyPath) ?? null;
    if (raw === null) {
      return {
        policy: DEFAULT_POLICY,
        provenance: builtinProvenance(policyPath),
        errors,
        warnings,
      };
    }
    const parsed = parsePolicyJson(raw, { sourceLabel: `workspace:${policyPath}` });
    if ('error' in parsed) {
      errors.push(parsed.error);
      return { policy: DEFAULT_POLICY, provenance: builtinProvenance(policyPath), errors, warnings };
    }
    const structErrors = validatePolicyStructure(parsed);
    if (structErrors.length) {
      errors.push(...structErrors);
      return { policy: DEFAULT_POLICY, provenance: builtinProvenance(policyPath), errors, warnings };
    }
    return {
      policy: parsed,
      provenance: loadedProvenance({ source: 'workspace', ref: 'workspace', path: policyPath, policy: parsed }),
      errors,
      warnings,
    };
  }

  const gitRef = resolved.ref;
  if (!token) {
    errors.push(
      'POLICY TRUST — GitHub token required to load tier policy from a trusted Git ref (policy-ref is not workspace).'
    );
    return { policy: DEFAULT_POLICY, provenance: builtinProvenance(policyPath), errors, warnings };
  }

  if (!fetchGitContent) {
    errors.push('POLICY TRUST — Internal error: fetchGitContent not configured.');
    return { policy: DEFAULT_POLICY, provenance: builtinProvenance(policyPath), errors, warnings };
  }

  const res = await fetchGitContent(gitRef, policyPath);
  if (res.status === 404) {
    warnings.push(
      `No policy at ${policyPath} on ref ${gitRef}; using built-in deny-by-default registry (optional absent policy).`
    );
    return {
      policy: DEFAULT_POLICY,
      provenance: {
        ...builtinProvenance(policyPath),
        ref: gitRef,
        source: 'builtin',
      },
      errors,
      warnings,
    };
  }

  if (res.status === 401 || res.status === 403) {
    errors.push(`POLICY TRUST — Authentication failed (${res.status}) loading policy at ref ${gitRef}.`);
    return { policy: DEFAULT_POLICY, provenance: builtinProvenance(policyPath), errors, warnings };
  }

  if (res.status === 429) {
    errors.push(`POLICY TRUST — Rate limited (429) loading policy at ref ${gitRef}.`);
    return { policy: DEFAULT_POLICY, provenance: builtinProvenance(policyPath), errors, warnings };
  }

  if (res.status < 200 || res.status >= 300 || !res.content) {
    errors.push(`POLICY TRUST — GitHub API ${res.status} loading policy at ref ${gitRef}.`);
    return { policy: DEFAULT_POLICY, provenance: builtinProvenance(policyPath), errors, warnings };
  }

  const parsed = parsePolicyJson(res.content, { sourceLabel: `${gitRef}:${policyPath}` });
  if ('error' in parsed) {
    errors.push(parsed.error);
    return { policy: DEFAULT_POLICY, provenance: builtinProvenance(policyPath), errors, warnings };
  }

  const structErrors = validatePolicyStructure(parsed);
  if (structErrors.length) {
    errors.push(...structErrors);
    return { policy: DEFAULT_POLICY, provenance: builtinProvenance(policyPath), errors, warnings };
  }

  return {
    policy: parsed,
    provenance: loadedProvenance({ source: 'git', ref: gitRef, path: policyPath, policy: parsed }),
    errors,
    warnings,
  };
}