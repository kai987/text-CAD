#!/usr/bin/env bash
# Install while CAD/web checks (main) or the archive download (PR) run.
set -euo pipefail
dir="${RUNNER_TEMP:?}/viewer-browser-setup"

install_browser() {
  # Never replace node_modules while the build or parity tests are using it.
  if [[ "${NPM_READY:-}" != true ]]; then
    npm ci --prefer-offline || return $?
  fi
  if [[ "${FONTS_HIT:-}" == true ]]; then
    python3 ci/browser_fonts.py restore ||
      echo "::warning::Font restore failed. Playwright will install all required dependencies."
  fi
  npx playwright install --with-deps --only-shell chromium
}

case "${1:-}" in
  start)
    mkdir "$dir"
    (
      rc=0
      install_browser || rc=$?
      printf '%s\n' "$rc" > "$dir/result.tmp"
      mv "$dir/result.tmp" "$dir/result"
    ) </dev/null >"$dir/install.log" 2>&1 &
    echo "$!" > "$dir/pid"
    ;;
  wait)
    pid=$(cat "$dir/pid")
    while [[ ! -f "$dir/result" ]] && kill -0 "$pid" 2>/dev/null; do
      sleep 0.2
    done
    cat "$dir/install.log"
    if [[ ! -f "$dir/result" ]]; then
      echo "Browser installation stopped before reporting its result." >&2
      exit 1
    fi
    exit "$(cat "$dir/result")"
    ;;
  *) exit 2 ;;
esac
