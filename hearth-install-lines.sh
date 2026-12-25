    # Added by https://yumima.github.io/, which serves this script: one more download on its
    # map. The country and nothing else is kept. DO_NOT_TRACK=1 or HEARTH_NO_COUNT=1 in the
    # environment turns that off; automated runs (CI) are not counted. In the background: the
    # install neither waits for it nor minds when it fails.
    if [ -z "${CI:-}${HEARTH_NO_COUNT:-}" ] && [ "${DO_NOT_TRACK:-0}" = 0 ] && [ "${BASE_URL#https://github.com/}" != "$BASE_URL" ]; then
        say "(Counted by country only, for the map on yumima.github.io; DO_NOT_TRACK=1 turns that off.)"
        if command -v curl >/dev/null 2>&1; then curl -fsS -m 10 -X POST "https://yumima-downloads.yumima.workers.dev/hit?p=hearth"
        else wget -q -T 10 -t 1 -O /dev/null --post-data= "https://yumima-downloads.yumima.workers.dev/hit?p=hearth"; fi >/dev/null 2>&1 </dev/null &
    fi
