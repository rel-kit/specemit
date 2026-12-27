# Phase 9 evidence

- `verify-cli-package.log`: the passing run of `bun run verify:cli-package` (66 checks).
- `negative-checks.txt`: the audit rules on doctored inputs, and the whole program failing on `node: --version` when the `@effect/platform-node-shared` pin is removed.
- `interactive/`: real pseudo-terminal sessions of the built CLI. `<runtime>-<scenario>.txt` has escape sequences removed, `.raw` is what the terminal received, `.files` has the exit code, the files written, the manifest source and, for completed runs, a no-terminal re-run from the saved config. Scenarios: `fixture` (Petstore file), `url` (`https://petstore3.swagger.io/api/v3/openapi.json`), `cancel` (Ctrl-C at the output folder prompt, exit 130, nothing written).
- `scripts/run-interactive.sh <node|bun> <fixture|url|cancel> <prefix> [url]` and `scripts/interactive-flow.exp` reproduce them (use `/usr/bin/expect`).
- `knip-report.txt`: `bunx knip --no-exit-code` after this phase's fixes (read-only).
