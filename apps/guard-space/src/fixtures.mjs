/**
 * Illustrative sample cases — not real PRs or ledger receipts.
 */

function isoDaysFromNow(days) {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().replace(/\.\d{3}Z$/, 'Z');
}

function isoDaysAgo(days) {
  return isoDaysFromNow(-days);
}

const coreIntentInner = (issued, expires) => `epicon_id: EPICON_C-000_CORE_evaluate_v1
ledger_id: operator:preview
scope: core
mode: normal
issued_at: ${issued}
expires_at: ${expires}
justification:
  VALUES INVOKED: Operator clarity over silent merge
  REASONING: Illustrative core change with declared scope
  ANCHORS:
    - packages/guard-core/src/index.mjs
    - EPICON Tiering Spec v0.1
  BOUNDARIES: Preview only — not a merge authorization
  COUNTERFACTUAL: Revert if evaluation path misclassifies tiers
counterfactuals:
  - Revert src/evaluate.py if benchmark fails
  - Split PR if scope envelope widens`;

export function buildExamples(now = Date.now()) {
  const issued = isoDaysAgo(1);
  const expires = isoDaysFromNow(90);
  const expiredIssued = isoDaysAgo(120);
  const expiredAt = isoDaysAgo(10);

  const wrap = (inner) => `\`\`\`intent\n${inner}\n\`\`\``;

  return [
    {
      id: 'missing-intent-ep2',
      title: 'Missing intent (EP-2 source)',
      description:
        'Illustrative: consequential application code without a declaration — expect QUARANTINE until intent is backfilled.',
      prBody: '## Summary\n\nIllustrative feature change.\n',
      paths: 'src/evaluate.py',
    },
    {
      id: 'docs-backfill-ep1',
      title: 'Docs-only (EP-1 backfill)',
      description: 'Illustrative: documentation-only path may PASS_WITH_BACKFILL without intent (fail-open EP-1).',
      prBody: 'Updates the guide.\n',
      paths: 'docs/guide.md',
    },
    {
      id: 'valid-core-ep2',
      title: 'Valid core intent (EP-2)',
      description: 'Illustrative: structured declaration aligned with a core-scoped path.',
      prBody: `## Evaluate path\n\n${wrap(coreIntentInner(issued, expires))}\n`,
      paths: 'src/evaluate.py',
    },
    {
      id: 'expired-ci-ep3',
      title: 'Expired authority (EP-3 CI)',
      description: 'Illustrative: constitutional CI path with expired intent — expect FAIL_CLOSED.',
      prBody: `## CI change\n\n${wrap(`epicon_id: EPICON_C-000_CI_workflow_v1
ledger_id: operator:preview
scope: ci
mode: normal
issued_at: ${expiredIssued}
expires_at: ${expiredAt}
justification:
  VALUES INVOKED: Time-bounded authority
  REASONING: Illustrative expired CI publication
  ANCHORS:
    - action.yml
    - .github/workflows/epicon-guard.yml
  BOUNDARIES: Expired — must re-publish
  COUNTERFACTUAL: Renew intent with version bump
counterfactuals:
  - Revert workflow if intent not renewed`)}`,
      paths: '.github/workflows/eval.yml',
    },
  ];
}

/** Fixed-clock fixtures for automated tests. */
export const FIXED_EXAMPLES = {
  missingEp2: { prBody: 'x', paths: ['src/evaluate.py'] },
  docsEp1: { prBody: 'x', paths: ['docs/guide.md'] },
  specsEp3: { prBody: 'x', paths: ['docs/specs/decision.md'] },
  unknownEp3: { prBody: 'x', paths: ['README.md', 'mystery/unknown.dat'] },
};