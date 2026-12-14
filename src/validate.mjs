#!/usr/bin/env node
/**
 * EPICON Guard — GitHub Action entrypoint (thin wrapper over @epicon-guard/guard-core).
 */

import { readFileSync, existsSync, appendFileSync } from 'node:fs';
import { join } from 'node:path';

import {
  formatSummary,
  loadTierPolicy,
  listPullRequestChangedPaths,
  resolveEnforcementStatus,
  shouldFailCheck,
  validatePullRequest,
  workflowAnnotation,
} from '../packages/guard-core/src/index.mjs';

const VALID_MODES = ['enforce', 'warn'];
const DEFAULT_POLICY_PATH = '.github/epicon-policy.json';
const MAX_PR_BODY_BYTES = 65536;

function annotate(level, msg) {
  console.log(workflowAnnotation(level, msg));
}

function setOutput(name, value) {
  if (process.env.GITHUB_OUTPUT) {
    const safe = String(value ?? '').replace(/\n/g, ' ');
    appendFileSync(process.env.GITHUB_OUTPUT, `${name}=${safe}\n`);
  }
}

function writeSummary(md) {
  if (process.env.GITHUB_STEP_SUMMARY) {
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, md + '\n');
  } else {
    console.log('\n' + md);
  }
}

const eventPath = process.env.GITHUB_EVENT_PATH;
if (!eventPath || !existsSync(eventPath)) {
  console.error('No GITHUB_EVENT_PATH — EPICON Guard must run on pull_request events.');
  process.exit(1);
}
const event = JSON.parse(readFileSync(eventPath, 'utf8'));
const pr = event.pull_request;
if (!pr) {
  console.error('Event payload has no pull_request — check workflow trigger.');
  process.exit(1);
}

const prBody = pr.body || '';
const repoFull = process.env.GITHUB_REPOSITORY || '';
const mode = (process.env.INPUT_MODE || 'enforce').toLowerCase();

if (!VALID_MODES.includes(mode)) {
  annotate('error', `Unsupported mode "${mode}" — use enforce or warn.`);
  process.exit(1);
}

if (Buffer.byteLength(prBody, 'utf8') > MAX_PR_BODY_BYTES) {
  annotate(
    'error',
    `Pull request body exceeds ${MAX_PR_BODY_BYTES} bytes — shorten the description or split the change.`
  );
  process.exit(1);
}

const token = process.env.INPUT_GITHUB_TOKEN || process.env.GITHUB_TOKEN;
const policyPath = process.env.INPUT_POLICY_PATH || DEFAULT_POLICY_PATH;

async function fetchGitContent(ref, path) {
  const encodedPath = path.split('/').map(encodeURIComponent).join('/');
  const res = await fetch(
    `https://api.github.com/repos/${repoFull}/contents/${encodedPath}?ref=${encodeURIComponent(ref)}`,
    { headers: { authorization: `Bearer ${token}`, accept: 'application/vnd.github+json' } }
  );
  if (!res.ok) {
    return { status: res.status };
  }
  const data = await res.json();
  if (!data.content) {
    return { status: res.status };
  }
  const content = Buffer.from(data.content, 'base64').toString('utf8');
  return { status: res.status, content };
}

function readWorkspaceFile(path) {
  const full = join(process.env.GITHUB_WORKSPACE || '.', path);
  if (!existsSync(full)) return null;
  return readFileSync(full, 'utf8');
}

const policyLoad = await loadTierPolicy({
  policyRefInput: process.env.INPUT_POLICY_REF,
  policyPath,
  pullRequest: pr,
  token,
  readWorkspaceFile,
  fetchGitContent,
});

const fileEvidence = await listPullRequestChangedPaths({
  prNumber: pr.number,
  repoFull,
  token,
  expectedChangedFiles: pr.changed_files,
});

let changedFiles = null;
let changedFilesComplete = true;
const filePreflightErrors = [];
if (fileEvidence === null) {
  annotate('warning', 'No token available — skipping changed-file analysis (tier + divergence).');
} else {
  changedFiles = fileEvidence.paths;
  changedFilesComplete = fileEvidence.complete;
  if (fileEvidence.apiFailed) {
    filePreflightErrors.push(
      'FILE EVIDENCE — GitHub API failed while listing pull request files; tier classification is unavailable.'
    );
    changedFiles = null;
    changedFilesComplete = false;
  } else if (!fileEvidence.complete) {
    filePreflightErrors.push(
      'FILE EVIDENCE — Incomplete changed-file list from GitHub API; enforcement blocked until file evidence is complete.'
    );
  }
}

if (policyLoad.provenance.source === 'git') {
  annotate(
    'notice',
    `Tier policy loaded from ref ${policyLoad.provenance.ref} at ${policyPath} (${policyLoad.provenance.policy_id}).`
  );
} else if (policyLoad.provenance.source === 'workspace') {
  annotate('notice', `Tier policy loaded from workspace ${policyPath} (${policyLoad.provenance.policy_id}).`);
}

for (const w of policyLoad.warnings) annotate('warning', w);

const result = validatePullRequest({
  prBody,
  changedFiles,
  changedFilesComplete,
  policy: policyLoad.policy,
});

for (const e of [...filePreflightErrors, ...policyLoad.errors]) {
  result.errors.unshift(e);
}
result.status = resolveEnforcementStatus({
  errors: result.errors,
  prTier: result.prTier,
  note: (msg) => result.notices.push(msg),
});
for (const e of result.errors) annotate('error', e);
for (const w of result.warnings) annotate('warning', w);
for (const n of result.notices) annotate('notice', n);

setOutput('tier', result.prTier);
setOutput('status', result.status);
setOutput('epicon_id', result.epicon_id);
setOutput('justification_hash', result.justification_hash);
setOutput('divergence_count', String(result.divergent.length));
setOutput('policy_source', policyLoad.provenance.source);
setOutput('policy_ref', policyLoad.provenance.ref);
setOutput('policy_path', policyLoad.provenance.path);
setOutput('policy_hash', policyLoad.provenance.hash);
setOutput('policy_id', policyLoad.provenance.policy_id);

const policyLine =
  `| **Policy** | \`${policyLoad.provenance.policy_id}\` · source \`${policyLoad.provenance.source}\` · ref \`${policyLoad.provenance.ref}\` · hash \`${policyLoad.provenance.hash.slice(0, 12)}…\` |`;

writeSummary(
  formatSummary(result).replace(
    '| **Divergent paths (I4)** |',
    `${policyLine}\n| **Divergent paths (I4)** |`
  ) +
    `\n> Spec: \`docs/specs/EPICON_TIERING_SPEC_v0.1.md\` · \`docs/epicon/EPICON-02.md\` · mode: \`${mode}\``
);

console.log(
  `\nEPICON Guard verdict: ${result.status} (tier ${result.prTier}, ${result.errors.length} error(s), ${result.warnings.length} warning(s))`
);

if (shouldFailCheck(result, mode)) {
  process.exit(1);
}
process.exit(0);