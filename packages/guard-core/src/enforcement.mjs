const TIER_ORDER = { 'EP-1': 1, 'EP-2': 2, 'EP-3': 3 };

/** @param {string} message */
function isInfrastructureEnforcementError(message) {
  return message.includes('POLICY TRUST') || message.startsWith('FILE EVIDENCE');
}

/**
 * @param {object} opts
 * @param {string[]} opts.errors
 * @param {'EP-1'|'EP-2'|'EP-3'} opts.prTier
 * @param {(msg: string) => void} [opts.note]
 */
export function resolveEnforcementStatus({ errors, prTier, note }) {
  if (errors.length === 0) {
    return 'PASS';
  }
  if (errors.some(isInfrastructureEnforcementError)) {
    return 'FAIL_CLOSED';
  }
  if (prTier === 'EP-1') {
    note?.(
      'EP-1 fail-open: intent is missing/invalid but all changes classify EP-1. ' +
        'Backfill the intent block before merge — this pass is marked, not silent (spec §8).'
    );
    return 'PASS_WITH_BACKFILL';
  }
  if (prTier === 'EP-2') {
    return 'QUARANTINE';
  }
  return 'FAIL_CLOSED';
}

export function shouldFailCheck(result, mode = 'enforce') {
  return (result.status === 'QUARANTINE' || result.status === 'FAIL_CLOSED') && mode === 'enforce';
}

export { TIER_ORDER };