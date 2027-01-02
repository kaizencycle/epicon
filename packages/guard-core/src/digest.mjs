/**
 * Node-only SHA-256 helpers (GitHub Action / policy trust). Not used in browser preview.
 */
import { createHash } from 'node:crypto';

/** @param {string} text */
export function sha256HexUtf8(text) {
  return createHash('sha256').update(text).digest('hex');
}

/** @param {object} value JSON-serializable policy object */
export function sha256HexPolicyObject(value) {
  return sha256HexUtf8(JSON.stringify(value));
}