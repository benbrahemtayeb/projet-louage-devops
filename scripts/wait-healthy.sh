#!/usr/bin/env bash
set -euo pipefail

urls=("$@")
if [[ ${#urls[@]} -eq 0 ]]; then
  urls=("http://localhost:3000/health" "http://localhost:8080/")
fi

attempts="${ATTEMPTS:-12}"
delay="${DELAY:-5}"

for url in "${urls[@]}"; do
  ok=0
  for i in $(seq 1 "$attempts"); do
    if curl -fsS -o /dev/null "$url"; then
      echo "[OK] $url répond (tentative $i/$attempts)"
      ok=1
      break
    fi
    echo "[..] $url pas encore prêt (tentative $i/$attempts)"
    sleep "$delay"
  done
  if [[ $ok -eq 0 ]]; then
    echo "staging non sain : $url ne répond pas" >&2
    exit 1
  fi
done

echo "staging sain"
exit 0
