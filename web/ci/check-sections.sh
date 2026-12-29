#!/usr/bin/env bash
set -euo pipefail
# These CPU-bound tests live in one file, so Node otherwise runs
# them serially. Complementary filters also include new cases.
apartment='^apartment '
node --test --test-name-pattern "$apartment" "$SECTION_PARITY_TEST" &
pid=$!
status=0
node --test --test-skip-pattern "$apartment" "$SECTION_PARITY_TEST" || status=1
wait "$pid" || status=1
exit "$status"
