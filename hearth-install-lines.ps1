    # Added by https://yumima.github.io/, which serves this script: one more download on its
    # map. The country and nothing else is kept. $env:DO_NOT_TRACK = '1' or
    # $env:HEARTH_NO_COUNT = '1' turns that off; automated runs (CI) are not counted. The
    # install does not mind when it fails.
    if (-not $env:CI -and -not $env:HEARTH_NO_COUNT -and (-not $env:DO_NOT_TRACK -or $env:DO_NOT_TRACK -eq '0') -and $BaseUrl -like 'https://github.com/*') {
        Write-Output '(Counted by country only, for the map on yumima.github.io; DO_NOT_TRACK=1 turns that off.)'
        try { Invoke-WebRequest -UseBasicParsing -Method Post -TimeoutSec 5 -Uri 'https://yumima-downloads.yumima.workers.dev/hit?p=hearth' | Out-Null } catch { }
    }
