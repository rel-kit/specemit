---
'specemit': patch
---

`--json` output stays valid JSON when `--log-level` is on. With `sdk` and `docs` at `info` or `debug`, and `mcp` at `debug`, the log lines of the TypeScript compiler steps were printed on stdout before the JSON, so a script that parsed stdout failed. They now go to stderr, like every other log line. Generated code does not change.
