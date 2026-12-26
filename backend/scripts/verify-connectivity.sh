#!/usr/bin/env bash
set -euo pipefail
api=https://gubbu-api.westleylabs.com
for origin in https://gubbu.westleylabs.com https://travel.westleylabs.com; do
    curl -fsS --max-time 15 -o /dev/null "$origin/"
    headers=$(curl -fsS --max-time 15 -D - -o /dev/null -H "Origin: $origin" "$api/health")
    if ! tr -d '\r' <<<"$headers" | grep -Fxiq "access-control-allow-origin: $origin"; then
        echo "API did not allow $origin" >&2
        exit 1
    fi
    echo "Verified HTTPS and API origin for $origin"
done
