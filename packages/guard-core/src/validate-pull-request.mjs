/**
 * Browser-safe PR validation (no Node built-ins). Digest optional via intentDigest.
 */
import { classifyFile, inEnvelope } from './classify.mjs';
import { DEFAULT_POLICY } from './default-policy.mjs';
import { resolveEnforcementStatus } from './enforcement.mjs';
import {
  EPICON_ID_REGEX,
  MEC_CONSTITUTIONAL_REGEX,
  VALID_MODES,
  VALID_SCOPES,
  extractIntentBlocks,
  parseIntent,
} from './intent.mjs';
import { TIER_ORDER } from './enforcement.mjs';

export { globMatch, classifyFile, inEnvelope } from './classify.mjs';

/**
 * @param {object} opts
 * @param {string} opts.prBody
 * @param {string[]|null} opts.changedFiles
 * @param {boolean} [opts.changedFilesComplete]
 * @param {object} [opts.policy]
 * @param {number} [opts.now]
 * @param {((raw: string) => string)|null} [opts.intentDigest] - null → empty justification_hash
 */
export function validatePullRequest({
  prBody,
  changedFiles = null,
  changedFilesComplete = true,
  policy = DEFAULT_POLICY,
  now = Date.now(),
  intentDigest = null,
}) {
  const errors = [];
  const warnings = [];
  const notices = [];

  const fail = (msg) => errors.push(msg);
  const warn = (msg) => warnings.push(msg);
  const note = (msg) => notices.push(msg);

  if (changedFiles !== null && changedFilesComplete === false) {
    fail(
      'FILE EVIDENCE — Incomplete changed-file enumeration; tier classification cannot be trusted. ' +
        'Retry when GitHub API pagination completes or compare against pull_request.changed_files.'
    );
  }

  const blocks = extractIntentBlocks(prBody || '');
  if (blocks.length === 0) {
    fail(
      'I1 VIOLATION — No EPICON Intent Publication found. Intent must precede authority ' +
        '(EPICON-02 §2.1). Add a ```intent fenced block per .github/PULL_REQUEST_TEMPLATE.md §3.'
    );
  }
  if (blocks.length > 1) {
    warn(
      `Multiple intent blocks found (${blocks.length}); validating the first. ` +
        'Intent evolution requires re-publication with a version bump, not parallel intents (EPICON-02 §7).'
    );
  }

  const intentRaw = blocks[0] || '';
  const justificationHashValue =
    intentRaw && intentDigest ? intentDigest(intentRaw.trim()) : '';

  const { fields, justification, counterfactuals } = intentRaw
    ? parseIntent(intentRaw)
    : { fields: {}, justification: {}, counterfactuals: [] };

  if (intentRaw) {
    if (!fields.epicon_id) {
      fail('Missing epicon_id (EPICON-02 §4.1). Format: EPICON_C-XXX_SCOPE_slug_v1');
    } else if (!EPICON_ID_REGEX.test(fields.epicon_id)) {
      fail(`Malformed epicon_id "${fields.epicon_id}". Expected EPICON_C-<cycle>_<SCOPE>_<slug>_v<N>.`);
    }

    if (!fields.ledger_id) {
      if (fields.author) {
        warn('Intent uses legacy `author` field; migrate to `ledger_id` per PULL_REQUEST_TEMPLATE §3.');
      } else {
        fail('Missing ledger_id — intent must bind to an actor (EPICON-02 §4.1).');
      }
    }

    if (!fields.scope) {
      fail('I3 VIOLATION — Missing scope. Authority must be scoped (EPICON-02 §2.3).');
    } else if (!VALID_SCOPES.includes(fields.scope)) {
      fail(`Invalid scope "${fields.scope}". Allowed: ${VALID_SCOPES.join(' | ')}.`);
    }

    if (fields.mode && !VALID_MODES.includes(fields.mode)) {
      warn(`Unrecognized mode "${fields.mode}" (expected normal | emergency).`);
    }
    if (fields.mode === 'standard') warn('mode "standard" is legacy; use "normal".');
    if (fields.mode === 'emergency') {
      note('EMERGENCY MODE declared — divergence tolerance does not increase; visibility does (EPICON-02 §5.3).');
    }

    const issued = fields.issued_at ? Date.parse(fields.issued_at) : NaN;
    const expires = fields.expires_at ? Date.parse(fields.expires_at) : NaN;

    if (!fields.issued_at || Number.isNaN(issued)) {
      fail('I3 VIOLATION — Missing or unparseable issued_at (ISO 8601 required).');
    }
    if (!fields.expires_at || Number.isNaN(expires)) {
      fail('I5 VIOLATION — Missing or unparseable expires_at. Expiration is mandatory (EPICON-02 §2.5).');
    }
    if (!Number.isNaN(issued) && !Number.isNaN(expires)) {
      if (expires <= issued) {
        fail('I5 VIOLATION — expires_at must be after issued_at. Authority must be time-bounded.');
      }
      if (issued > now + 120_000) {
        fail(
          'I3 VIOLATION — issued_at is in the future. Intent publication must not predate authority claims.'
        );
      }
      if (now > expires) {
        fail(
          'I5 VIOLATION — Intent has EXPIRED. Authority terminates at expires_at; ' +
            'no renewal without new Intent Publication (EPICON-02 §5.4). Re-publish with a version bump.'
        );
      }
      const days = (expires - issued) / 86400000;
      if (days > 120) {
        warn(
          `Authority window is ${Math.round(days)} days — long-lived intents weaken the Expiration Witness. Consider <= 90 days.`
        );
      }
    }

    const requiredJ = ['VALUES INVOKED', 'REASONING', 'ANCHORS', 'BOUNDARIES', 'COUNTERFACTUAL'];
    for (const key of requiredJ) {
      const present =
        key in justification ||
        (key === 'ANCHORS' && (justification.ANCHORS_LIST?.length || justification.ANCHORS));
      if (!present) {
        fail(
          `I6 — justification missing "${key}". Narrative claims may not substitute structured justification (EPICON-02 §2.6).`
        );
      }
    }
    const anchorCount = justification.ANCHORS_LIST?.length ?? (justification.ANCHORS ? 1 : 0);
    if (anchorCount < 2) {
      warn(`Only ${anchorCount} anchor(s) found — ej.schema.json requires >= 2 independent epistemic anchors.`);
    }

    if (counterfactuals.length === 0) {
      fail('Missing counterfactuals list — falsifiability conditions are required (EPICON-02 §4.1).');
    }

    if (fields.mec_citation) {
      if (MEC_CONSTITUTIONAL_REGEX.test(fields.mec_citation)) {
        note(`MEC citation valid: ${fields.mec_citation}`);
      } else {
        fail(
          `Malformed mec_citation "${fields.mec_citation}" — must match MEC_CONSTITUTIONAL_PATTERN (packages/mec-parser).`
        );
      }
    }

    const cyc = fields.epicon_id?.match(/^EPICON_C-(\d+)_/);
    if (cyc && Number(cyc[1]) === 0) warn('epicon_id cycle is C-0 — fill in the real cycle number.');
  }

  let prTier = changedFiles === null ? 'EP-3' : 'EP-1';
  let tierRule = changedFiles === null ? '5.2-deny-by-default:unclassifiable' : 'no-consequential-paths';
  const divergent = [];
  const fileTiers = [];

  if (changedFiles && changedFiles.length > 0) {
    for (const f of changedFiles) {
      const { tier, rule } = classifyFile(policy, f);
      fileTiers.push({ path: f, tier, rule });
      if (TIER_ORDER[tier] > TIER_ORDER[prTier]) {
        prTier = tier;
        tierRule = rule;
      }
      if (fields.scope && VALID_SCOPES.includes(fields.scope) && !inEnvelope(fields.scope, f)) {
        divergent.push(f);
      }
    }

    if (divergent.length > 0 && intentRaw) {
      warn(
        `I4 DIVERGENCE — ${divergent.length} changed file(s) outside the declared scope envelope ` +
          `"${fields.scope}": ${divergent.slice(0, 8).join(', ')}${divergent.length > 8 ? ', …' : ''}. ` +
          'Divergence is a state condition, not an accusation (EPICON-02 §3.3). ' +
          'Either widen the declared scope via intent re-publication, or split the PR.'
      );
    }
  } else if (changedFiles && changedFiles.length === 0) {
    note('No changed files reported for this PR.');
  }

  const status = resolveEnforcementStatus({ errors, prTier, note });

  return {
    status,
    prTier,
    tierRule,
    epicon_id: fields.epicon_id || '',
    ledger_id: fields.ledger_id || fields.author || '',
    scope: fields.scope || '',
    issued_at: fields.issued_at || '',
    expires_at: fields.expires_at || '',
    justification_hash: justificationHashValue,
    divergent,
    fileTiers,
    errors,
    warnings,
    notices,
    fields,
    intentBlockCount: blocks.length,
  };
}