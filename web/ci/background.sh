#!/usr/bin/env bash
# Join from a later step even if an intervening check fails. Only a complete
# result file supplies an exit code. A vanished process cannot pass.
set -euo pipefail
case "$2" in
  browser|cad|sections) dir="${RUNNER_TEMP:?}/viewer-$2" ;;
  *) exit 2 ;;
esac
case "$1" in
  start)
    shift 2
    (( $# > 0 )) || exit 2
    mkdir "$dir"
    (
      started=$(date +%s)
      rc=0
      "$@" || rc=$?
      printf '%s %s %s\n' "$rc" "$started" "$(date +%s)" > "$dir/result.tmp"
      mv "$dir/result.tmp" "$dir/result"
    ) </dev/null >"$dir/task.log" 2>&1 &
    echo "$!" > "$dir/pid"
    ;;
  wait)
    joined=$(date +%s)
    pid=$(cat "$dir/pid")
    while [[ ! -f "$dir/result" ]] && kill -0 "$pid" 2>/dev/null; do
      sleep 0.2
    done
    cat "$dir/task.log"
    if [[ ! -f "$dir/result" ]]; then
      echo "$2 stopped before reporting its result." >&2
      exit 1
    fi
    read -r rc started finished < "$dir/result"
    echo "$2 ran for $((finished - started))s, waited $((finished > joined ? finished - joined : 0))s at join"
    exit "$rc"
    ;;
  *) exit 2 ;;
esac
