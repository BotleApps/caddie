#!/usr/bin/env bash
set -euo pipefail

: "${APPLE_TEAM_ID:?APPLE_TEAM_ID is required for signature verification}"
shopt -s nullglob
APPS=(release/mac*/Caddie.app)
DMGS=(release/*.dmg)
if [ "${#APPS[@]}" -ne 2 ] || [ "${#DMGS[@]}" -ne 2 ]; then
  echo "Expected two app bundles and two DMGs (arm64 and x64)." >&2
  exit 1
fi

verify_identity() {
  local details
  details=$(codesign --display --verbose=4 "$1" 2>&1)
  printf '%s\n' "$details"
  grep -q '^Authority=Developer ID Application:' <<< "$details"
  grep -Fxq "TeamIdentifier=$APPLE_TEAM_ID" <<< "$details"
}

{
  for app in "${APPS[@]}"; do
    echo "Verifying $app"
    codesign --verify --deep --strict --verbose=2 "$app"
    verify_identity "$app"
    xcrun stapler validate "$app"
    spctl --assess --type execute --verbose=4 "$app"
  done
  for dmg in "${DMGS[@]}"; do
    echo "Verifying $dmg"
    codesign --verify --strict --verbose=2 "$dmg"
    verify_identity "$dmg"
    xcrun stapler validate "$dmg"
    spctl --assess --type open --context context:primary-signature --verbose=4 "$dmg"
    shasum -a 256 "$dmg"
  done
} 2>&1 | tee release/mac-verification.txt
