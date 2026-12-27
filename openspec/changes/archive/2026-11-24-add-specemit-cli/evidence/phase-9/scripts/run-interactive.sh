#!/bin/sh
# Usage: run-interactive.sh <node|bun> <fixture|url|cancel> <out-prefix> [spec-url]
# Runs one interactive session of the built CLI in a fresh temporary project and
# writes <out-prefix>.raw (terminal bytes), <out-prefix>.txt (escape sequences
# removed) and <out-prefix>.files (what was written, with exit code). The
# temporary project is deleted afterwards.
set -u
runtime=$1; scenario=$2; url=${4:-}
prefix=$(cd "$(dirname "$3")" && pwd)/$(basename "$3")
repo=$(cd "$(dirname "$0")/../../../../../.." && pwd)
here=$(cd "$(dirname "$0")" && pwd)
project=$(mktemp -d "${TMPDIR:-/tmp}/specemit-interactive-XXXXXX")
trap 'rm -rf "$project"' EXIT
cp "$repo/packages/sdk-generator/fixtures/petstore-v3.json" "$project/petstore-v3.json"
case $scenario in
  fixture) spec=./petstore-v3.json; mode=complete ;;
  url) spec=$url; mode=complete ;;
  cancel) spec=./petstore-v3.json; mode=cancel ;;
esac
cd "$project" || exit 1
env -u CI OUT="$prefix.raw" /usr/bin/expect "$here/interactive-flow.exp" "$runtime" "$repo/packages/cli/dist/bin.js" "$spec" "$mode" > "$prefix.exit" 2>&1
# Strip colour and cursor sequences and carriage returns for reading, and the
# machine's repository path from the spawn line.
perl -pe 's/\e\[[0-9;?]*[A-Za-z]//g; s/\r//g' "$prefix.raw" | sed "s|$repo|<repo>|g" > "$prefix.txt"
sed -i.bak "s|$repo|<repo>|g" "$prefix.raw" && rm -f "$prefix.raw.bak"
{
  echo "scenario: $runtime $scenario"
  grep '^EXIT' "$prefix.exit"
  echo "files written (relative to the temporary project):"
  find . -type f ! -name petstore-v3.json | sed 's|^\./||' | sort | sed -n '1,4p'
  echo "... total files (excluding the copied fixture): $(find . -type f ! -name petstore-v3.json | wc -l | tr -d ' ')"
  if [ -f specemit/specemit.manifest.json ]; then
    echo "--- manifest source"; sed -n '/"source"/,/^  }/p' specemit/specemit.manifest.json
  fi
  if [ -f specemit.config.ts ]; then
    echo "--- specemit.config.ts"; cat specemit.config.ts
    echo "--- re-run from the saved config, no terminal: $runtime <cli> generate --yes"
    env -u CI "$runtime" "$repo/packages/cli/dist/bin.js" generate --yes < /dev/null > "$prefix.rerun" 2>&1
    code=$?
    sed "s|$repo|<repo>|g" "$prefix.rerun" | tail -8
    echo "exit code: $code"
    rm -f "$prefix.rerun"
  fi
} > "$prefix.files"
rm -f "$prefix.exit"
