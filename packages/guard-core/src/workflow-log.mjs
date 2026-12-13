/** Escape user-controlled text for GitHub Actions workflow commands. */
export function escapeWorkflowMessage(msg) {
  return String(msg).replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A');
}

export function workflowAnnotation(level, msg) {
  return `::${level}::${escapeWorkflowMessage(msg)}`;
}