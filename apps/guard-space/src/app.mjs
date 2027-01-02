import {
  DEFAULT_POLICY,
  extractIntentBlocks,
  validatePreviewRequest,
} from '../../../packages/guard-core/src/browser.mjs';

import { buildExamples } from './fixtures.mjs';
import { buildIntentMarkdown, mergeIntentIntoBody, wrapIntentBlock } from './intent-builder.mjs';
import {
  inputFingerprint,
  MAX_PR_BODY_BYTES,
  parseChangedPaths,
  validatePrBodySize,
} from './limits.mjs';
import { buildExportJson } from './report.mjs';

const state = {
  examples: buildExamples(),
  personalDraft: { prBody: '', paths: '' },
  activeTab: 'your',
  verdict: null,
  verdictStale: true,
  verdictFingerprint: '',
  buildMeta: null,
};

const el = {
  exampleTabs: document.getElementById('example-tabs'),
  exampleDesc: document.getElementById('example-desc'),
  prBody: document.getElementById('pr-body'),
  paths: document.getElementById('paths'),
  bodyBytesHint: document.getElementById('body-bytes-hint'),
  inputError: document.getElementById('input-error'),
  btnRun: document.getElementById('btn-run'),
  btnClear: document.getElementById('btn-clear'),
  verdictSection: document.getElementById('verdict-section'),
  verdictPill: document.getElementById('verdict-pill'),
  verdictBody: document.getElementById('verdict-body'),
  btnCopyIntent: document.getElementById('btn-copy-intent'),
  btnDownload: document.getElementById('btn-download'),
  exportDetailed: document.getElementById('export-detailed'),
  liveStatus: document.getElementById('live-status'),
  buildMeta: document.getElementById('build-meta'),
  intentPreview: document.getElementById('intent-preview'),
  builderError: document.getElementById('builder-error'),
};

function utf8Bytes(s) {
  return new TextEncoder().encode(s).length;
}

function currentFingerprint() {
  return inputFingerprint(el.prBody.value, el.paths.value);
}

function updateBodyHint() {
  const n = utf8Bytes(el.prBody.value);
  el.bodyBytesHint.textContent = `${n} / ${MAX_PR_BODY_BYTES} UTF-8 bytes`;
}

function invalidateVerdict() {
  state.verdictStale = true;
  state.verdict = null;
  state.verdictFingerprint = '';
  el.verdictSection.hidden = true;
  el.verdictPill.innerHTML = '';
  el.verdictBody.innerHTML = '';
  el.btnDownload.disabled = true;
}

function announce(msg) {
  el.liveStatus.textContent = msg;
}

function savePersonalDraft() {
  if (state.activeTab === 'your') {
    state.personalDraft = { prBody: el.prBody.value, paths: el.paths.value };
  }
}

function loadPersonalDraft() {
  el.prBody.value = state.personalDraft.prBody;
  el.paths.value = state.personalDraft.paths;
  updateBodyHint();
}

function confirmReplace() {
  const hasText = el.prBody.value.trim() || el.paths.value.trim();
  if (!hasText) return true;
  return window.confirm(
    'Replace your current PR draft with this example? Your draft is preserved when you return to Your PR.'
  );
}

function setTabHighlight(id) {
  for (const btn of el.exampleTabs.querySelectorAll('button')) {
    btn.setAttribute('aria-selected', btn.dataset.tabId === id ? 'true' : 'false');
  }
}

function selectTab(id) {
  if (id === state.activeTab) {
    setTabHighlight(id);
    return;
  }
  const previousTab = state.activeTab;

  if (id === 'your') {
    savePersonalDraft();
    invalidateVerdict();
    state.activeTab = 'your';
    setTabHighlight('your');
    loadPersonalDraft();
    el.exampleDesc.textContent = '';
    return;
  }

  savePersonalDraft();
  const ex = state.examples.find((e) => e.id === id);
  if (!ex) return;
  if (!confirmReplace()) {
    setTabHighlight(previousTab);
    return;
  }
  invalidateVerdict();
  state.activeTab = id;
  setTabHighlight(id);
  el.prBody.value = ex.prBody;
  el.paths.value = ex.paths;
  el.exampleDesc.textContent = ex.description;
  updateBodyHint();
}

function renderTabs() {
  el.exampleTabs.innerHTML = '';
  const your = document.createElement('button');
  your.type = 'button';
  your.role = 'tab';
  your.dataset.tabId = 'your';
  your.textContent = 'Your PR';
  your.addEventListener('click', () => selectTab('your'));
  el.exampleTabs.appendChild(your);
  for (const ex of state.examples) {
    const b = document.createElement('button');
    b.type = 'button';
    b.role = 'tab';
    b.dataset.tabId = ex.id;
    b.textContent = ex.title;
    b.addEventListener('click', () => selectTab(ex.id));
    el.exampleTabs.appendChild(b);
  }
  selectTab('your');
}

function readFormFields() {
  return {
    epicon_id: document.getElementById('f-epicon-id').value,
    ledger_id: document.getElementById('f-ledger-id').value,
    scope: document.getElementById('f-scope').value,
    mode: document.getElementById('f-mode').value,
    issued_at: document.getElementById('f-issued').value,
    expires_at: document.getElementById('f-expires').value,
    values: document.getElementById('f-values').value,
    reasoning: document.getElementById('f-reasoning').value,
    anchors: document.getElementById('f-anchors').value,
    boundaries: document.getElementById('f-boundaries').value,
    counterfactual: document.getElementById('f-counterfactual').value,
    counterfactuals: document.getElementById('f-counterfactuals').value,
  };
}

function showInputError(msg) {
  el.inputError.hidden = !msg;
  el.inputError.textContent = msg || '';
}

function showBuilderError(msg) {
  if (el.builderError) {
    el.builderError.hidden = !msg;
    el.builderError.textContent = msg || '';
  }
}

function computeVerdictOrNull() {
  const bodyCheck = validatePrBodySize(el.prBody.value);
  if (!bodyCheck.ok) return null;
  const pathCheck = parseChangedPaths(el.paths.value);
  if (!pathCheck.ok) return null;
  const now = Date.now();
  const result = validatePreviewRequest({
    prBody: el.prBody.value,
    changedFiles: pathCheck.paths,
    policy: DEFAULT_POLICY,
    now,
  });
  return { result, now, paths: pathCheck.paths, fingerprint: currentFingerprint() };
}

function applyVerdict(computed) {
  if (!computed) return false;
  state.verdict = computed;
  state.verdictFingerprint = computed.fingerprint;
  state.verdictStale = false;
  renderVerdict(computed.result);
  el.btnDownload.disabled = false;
  return true;
}

function runCheck() {
  savePersonalDraft();
  showInputError('');
  invalidateVerdict();

  const bodyCheck = validatePrBodySize(el.prBody.value);
  if (!bodyCheck.ok) {
    showInputError(bodyCheck.message);
    announce('Input validation failed');
    return;
  }
  const pathCheck = parseChangedPaths(el.paths.value);
  if (!pathCheck.ok) {
    showInputError(pathCheck.message);
    announce('Path validation failed');
    return;
  }

  const computed = computeVerdictOrNull();
  if (!computed) return;
  applyVerdict(computed);
  announce(`Verdict ${computed.result.status}, tier ${computed.result.prTier}`);
}

/** Re-run engine at current clock for visible verdict + export integrity. */
function refreshVerdictAtCurrentClock() {
  if (state.verdictStale) return false;
  if (state.verdictFingerprint !== currentFingerprint()) {
    invalidateVerdict();
    announce('Inputs changed — rerun check');
    return false;
  }
  const computed = computeVerdictOrNull();
  if (!computed) {
    invalidateVerdict();
    return false;
  }
  applyVerdict(computed);
  return true;
}

function statusPill(status) {
  const labels = {
    PASS: 'PASS ✓',
    PASS_WITH_BACKFILL: 'PASS WITH BACKFILL',
    QUARANTINE: 'QUARANTINE',
    FAIL_CLOSED: 'FAIL CLOSED',
  };
  return `<span class="status-pill status-${status}" data-verdict-status="${status}">${labels[status] || status}</span>`;
}

function renderVerdict(result) {
  el.verdictSection.hidden = false;
  el.verdictPill.innerHTML = statusPill(result.status);

  const fileRows =
    result.fileTiers
      ?.map(
        (f) =>
          `<li><code>${escapeHtml(f.path)}</code> → ${f.tier} <span class="hint">(${escapeHtml(f.rule)})</span></li>`
      )
      .join('') || '';

  const nextSteps = [];
  if (result.status === 'PASS_WITH_BACKFILL') {
    nextSteps.push('Backfill a full intent block before merge — EP-1 fail-open is marked, not silent.');
  }
  if (result.status === 'QUARANTINE') {
    nextSteps.push('Publish a valid intent block or reduce change tier before merge.');
  }
  if (result.status === 'FAIL_CLOSED') {
    nextSteps.push('Repair violations or split the PR; do not merge without repository gate clearance.');
  }
  if (result.divergent.length) {
    nextSteps.push(
      'Scope divergence (I4): widen scope via intent re-publication or remove out-of-envelope paths.'
    );
  }
  if (result.intentBlockCount > 1) {
    nextSteps.push(
      'Multiple intent blocks detected — only the first is validated; consolidate or bump version.'
    );
  }

  el.verdictBody.innerHTML = `
    <p><strong>Highest tier:</strong> ${result.prTier} · <strong>Rule:</strong> <code>${escapeHtml(result.tierRule)}</code></p>
    <p><strong>Declared scope:</strong> ${escapeHtml(result.scope || '—')} · <strong>Expires:</strong> ${escapeHtml(result.expires_at || '—')}</p>
    <h3>Path classification</h3>
    <ul class="list-compact">${fileRows}</ul>
    ${
      result.errors.length
        ? `<h3>Errors</h3><ul class="list-compact">${result.errors.map((e) => `<li>${escapeHtml(e)}</li>`).join('')}</ul>`
        : ''
    }
    ${
      result.warnings.length
        ? `<h3>Warnings</h3><ul class="list-compact">${result.warnings.map((w) => `<li>${escapeHtml(w)}</li>`).join('')}</ul>`
        : ''
    }
    ${
      result.notices.length
        ? `<h3>Notices</h3><ul class="list-compact">${result.notices.map((n) => `<li>${escapeHtml(n)}</li>`).join('')}</ul>`
        : ''
    }
    ${
      nextSteps.length
        ? `<h3>Suggested next steps</h3><ul class="list-compact">${nextSteps.map((s) => `<li>${escapeHtml(s)}</li>`).join('')}</ul>`
        : ''
    }
  `;
}

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

async function copyIntentBlock() {
  const blocks = extractIntentBlocks(el.prBody.value);
  const text = blocks[0] ? wrapIntentBlock(blocks[0]) : '';
  if (!text) {
    announce('No intent block to copy');
    return;
  }
  try {
    await navigator.clipboard.writeText(text);
    announce('Intent block copied');
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
    announce('Intent block copied (fallback)');
  }
}

function downloadReport() {
  if (!state.verdict || state.verdictStale) {
    announce('Run a fresh check before export');
    return;
  }
  if (!refreshVerdictAtCurrentClock() || !state.verdict) {
    announce('Export blocked — refresh the check first');
    return;
  }

  const { result, paths } = state.verdict;
  const now = Date.now();
  const expires = result.expires_at ? Date.parse(result.expires_at) : NaN;
  if (!Number.isNaN(expires) && now > expires) {
    announce(`Authority expired at current clock — export verdict: ${result.status}`);
  }

  const json = buildExportJson({
    result,
    meta: {
      generatedAt: now,
      policyId: DEFAULT_POLICY.policy_id,
      sourceRevision: state.buildMeta?.revision || 'unknown',
      prBodyBytes: utf8Bytes(el.prBody.value),
      pathCount: paths.length,
    },
    detailed: el.exportDetailed.checked,
  });
  const blob = new Blob([JSON.stringify(json, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `epicon-guard-preview-${Date.now()}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
  announce('Report downloaded');
}

async function loadBuildMeta() {
  try {
    const res = await fetch('build-info.json', { cache: 'no-store' });
    if (res.ok) {
      state.buildMeta = await res.json();
      el.buildMeta.textContent = `Build ${state.buildMeta.revision?.slice(0, 7) || '?'} · policy ${state.buildMeta.policy_id || DEFAULT_POLICY.policy_id}`;
    }
  } catch {
    el.buildMeta.textContent = `Policy ${DEFAULT_POLICY.policy_id} (local dev)`;
  }
}

function clearBuilderPreview() {
  el.intentPreview.hidden = true;
  el.intentPreview.textContent = '';
}

function runBuilder() {
  showBuilderError('');
  const built = buildIntentMarkdown(readFormFields());
  if (!built.ok) {
    showBuilderError(built.message);
    clearBuilderPreview();
    return null;
  }
  return built.inner;
}

document.getElementById('btn-preview-intent').addEventListener('click', () => {
  const inner = runBuilder();
  if (!inner) return;
  el.intentPreview.hidden = false;
  el.intentPreview.textContent = wrapIntentBlock(inner);
});

document.getElementById('btn-insert-intent').addEventListener('click', () => {
  const inner = runBuilder();
  if (!inner) return;
  if (!window.confirm('Replace the first ```intent block (or append) with the builder output?')) return;
  el.prBody.value = mergeIntentIntoBody(el.prBody.value, inner, 'first');
  updateBodyHint();
  invalidateVerdict();
});

el.btnRun.addEventListener('click', runCheck);
el.btnClear.addEventListener('click', () => {
  if (!window.confirm('Clear your PR draft and verdict?')) return;
  state.personalDraft = { prBody: '', paths: '' };
  el.prBody.value = '';
  el.paths.value = '';
  updateBodyHint();
  invalidateVerdict();
  selectTab('your');
});

el.btnCopyIntent.addEventListener('click', copyIntentBlock);
el.btnDownload.addEventListener('click', downloadReport);
el.btnDownload.disabled = true;

for (const input of [el.prBody, el.paths]) {
  input.addEventListener('input', () => {
    updateBodyHint();
    invalidateVerdict();
  });
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && state.verdict && !state.verdictStale) {
    refreshVerdictAtCurrentClock();
  }
});

renderTabs();
updateBodyHint();
loadBuildMeta();