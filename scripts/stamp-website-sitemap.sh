#!/usr/bin/env bash
# Stamp website/sitemap.xml lastmod from the latest commit touching index.html.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SITEMAP="${ROOT}/website/sitemap.xml"

if [[ ! -f "${SITEMAP}" ]]; then
  echo "stamp-website-sitemap: missing ${SITEMAP}" >&2
  exit 1
fi

LASTMOD="$(git -C "${ROOT}" log -1 --format=%aI -- website/index.html 2>/dev/null | cut -dT -f1 || true)"
if [[ -z "${LASTMOD}" ]]; then
  LASTMOD="$(date -u +%Y-%m-%d)"
fi

sed -i "s|<lastmod>[^<]*</lastmod>|<lastmod>${LASTMOD}</lastmod>|" "${SITEMAP}"
echo "stamp-website-sitemap: lastmod=${LASTMOD}"
