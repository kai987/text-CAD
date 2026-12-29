#!/usr/bin/env bash
set -euo pipefail
ci=$(dirname "$0")
case "${1:-}" in
  start) exec bash "$ci/background.sh" start browser bash "$0" install ;;
  wait) exec bash "$ci/background.sh" wait browser ;;
  install)
    # Never replace node_modules during web tests.
    if [[ "${NPM_READY:-}" != true ]]; then
      npm ci --prefer-offline
    fi
    if [[ "${FONTS_HIT:-}" == true ]]; then
      python3 ci/browser_fonts.py restore ||
        echo "::warning::Font restore failed. Playwright will install all required dependencies."
    fi
    npx playwright install --with-deps --only-shell chromium
    ;;
  *) exit 2 ;;
esac
