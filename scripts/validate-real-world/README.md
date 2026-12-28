# Real-world validation

`bun run test:real-world` runs the built `specemit` CLI against 42 public
OpenAPI specifications and Postman collections and records what passed. It is
the repeatable form of a validation that was first done by hand: it catches
regressions that fixtures do not, because real specifications are large,
inconsistent and use features nobody wrote a fixture for.

It needs network access (inputs are downloaded, and a few generated SDKs make
one live call), takes minutes to hours depending on what is selected, and is
**not part of CI**. Run it before a release or after a change to parsing,
normalization or a target.

## Running it

```sh
cd packages/cli && bun run build        # the run uses packages/cli/dist/bin.js
cd ../.. && bun run test:real-world --skip-heavy
```

The run stops at once with a clear message when the CLI is not built.

For every selected entry the runner:

1. downloads the input into `<out>/corpus/` (reused on later runs);
2. runs `inspect`, `sdk --verify`, `docs`, `scalar`, `postman`,
   `mcp --verify --allow-large` and `convert`, each with `--yes --json`, one
   process at a time, each under a time limit; a step that passes its limit is
   killed with its whole process group and recorded as `Timeout`;
3. if the entry defines a `smoke` call and the SDK step passed, imports the
   generated SDK in a separate Bun process and makes that call.

A failing step never stops the run: it is recorded and the next step runs.

## Flags

| Flag                  | Effect                                                                 |
| --------------------- | ---------------------------------------------------------------------- |
| `--only <regex>`      | Run the entries whose name matches the regular expression.             |
| `--group <name>`      | Run one section: `ksa`, `world` or `postman`.                          |
| `--skip-heavy`        | Leave out the entries marked `heavy` (15 large specifications).        |
| `--no-smoke`          | Make no live calls.                                                    |
| `--offline`           | Use cached inputs only; an entry that is not cached fails its `input`. |
| `--out <dir>`         | Results folder. Default `auto-generated/real-world/` (gitignored).     |
| `--timeout <seconds>` | Time limit of one CLI step. Default 420.                               |
| `--json`              | Print the full report as JSON on stdout instead of the summary.        |
| `--help`              | Print the flags.                                                       |

Pass flags after the script name: `bun run test:real-world --only '^petstore'`.

The exit status is 0 only when every input was obtained, every executed step
passed and no smoke call failed. A smoke call the remote API could not answer
(HTTP 5xx or 429, a network error, no answer within 60 seconds) is recorded as
`unavailable` and does not fail the run.

## Results

Everything is written under `<out>`:

| Path                                      | Content                                                                                    |
| ----------------------------------------- | ------------------------------------------------------------------------------------------ |
| `results.md`                              | The matrix (entry × check) and each failure's tag, code, message and pointer.              |
| `results.json`                            | Full detail: every step's status, exit code, duration, warning count, error and arguments. |
| `out/<name>/`                             | The generated targets of an entry. Open with `specemit preview <out>/out/<name>`.          |
| `logs/<name>.<step>.json` / `.stderr.txt` | The raw output of each CLI step.                                                           |
| `corpus/`                                 | The downloaded inputs.                                                                     |

The summary goes to stdout and progress logs (one line per step) to stderr.

## Adding a specification

Add an entry to `corpus.json`:

```json
{
  "name": "my-api",
  "group": "world",
  "url": "https://example.com/openapi.yaml"
}
```

`name` is lowercase letters, digits and dashes, and must be unique: it names
the cached input and the output folder. The cached file gets a `.yaml`
extension when the URL ends in `.yaml` or `.yml`, otherwise `.json`. Optional
members:

- `"heavy": true`: a large specification that `--skip-heavy` leaves out.
- `"mcp": ["--read-only"]` or `["--tag", "Name"]`: extra arguments of the
  `mcp` step, for a specification with more than 500 operations.
- `"skipVerify": true` with a `"reason"`: run the `sdk` step without
  `--verify` (the type-check of a very large SDK needs more memory than a
  laptop has).
- `"fetch": "url"`: hand the URL to the CLI instead of a downloaded file, for
  a specification with relative external `$ref`s.
- `"smoke": { "resource": "store", "method": "getInventory" }`: a live call
  through the generated SDK, optionally with `"input": { ... }` and a
  `"baseUrl"`. Choose a read-only endpoint that needs no credentials.

Then run `bun run test:real-world --only '^my-api$'`.

## Code

The entry script is `scripts/validate-real-world.ts`; the program is in this
folder, written with Effect in the style of `scripts/verify-cli-package/`
(whose `CommandRunner` it reuses). Tests are in `tests/real-world/` and need
no network: `bun test tests/real-world`.
