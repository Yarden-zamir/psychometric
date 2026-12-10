#!/bin/sh
# The kitshn build (kitshn.recipe.ts): the NITE sets in site/banks/.
# - A deploy from this computer uses the sets that `node tools/build-banks.mjs` wrote.
# - A GitHub Actions run has no NITE PDFs (they never go into git), so it downloads the built sets from the release
#   `nite-banks` of this repo and checks their SHA-256 sums.
# No sets fails the deploy. The Worker would start with the built-in set only (loadManifest), and nobody would see it.
set -eu
if [ -f site/banks/manifest.json ]; then
  echo "NITE sets: site/banks/ from the local build"
  exit 0
fi
base="https://github.com/${GITHUB_REPOSITORY:-Yarden-zamir/psychometric}/releases/download/nite-banks"
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
if ! curl -fsSL "$base/SHA256SUMS" -o "$work/SHA256SUMS" || ! curl -fsSL "$base/nite-banks.tar" -o "$work/nite-banks.tar"; then
  echo "No NITE sets: run node tools/build-banks.mjs, or publish the release nite-banks (AGENTS.md, Deploy)." >&2
  exit 1
fi
(cd "$work" && sha256sum -c SHA256SUMS)
tar -xf "$work/nite-banks.tar" -C site
test -f site/banks/manifest.json
echo "NITE sets: $(find site/banks -type f | wc -l | tr -d ' ') files from the release nite-banks"
