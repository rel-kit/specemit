# Specemit guide

The developer guide: a Blume site of task guides. Pages are in `docs/`, one `meta.ts` per folder sets their order, and `blume.config.ts` holds the site settings. `bun run --cwd apps/guide dev` serves it on 4500; `bun run --cwd apps/guide check` runs the typecheck, link validation, the coverage test and the build.

## Contributing: preview screenshots

The guide's four preview images (Docs, Scalar, MCP, Postman) and the landing page's views are generated from the Petstore fixture, never edited by hand.

### Regenerate the screenshots

```bash
bun run capture:cli-previews
```

It builds the CLI, generates every target from `packages/sdk-generator/fixtures/petstore-v3.json` into a temporary folder under the git-ignored `build/` directory, starts `specemit preview` on a free port in the 47000–48999 range and photographs each of the five views and one operation page at 1440×1000 (device scale factor 1) with the installed Google Chrome, headless and with its own throw-away profile. It stops Chrome and the server and deletes the temporary folder, whether it succeeds or fails.

- Needs Google Chrome (the macOS application path is the default; set `CHROME_PATH` for another Chrome or Chromium) and, for the build, a normal `bun install`. `CAPTURE_PREVIEW_PORT` fixes the preview port.
- Output: `<view>.png` for `docs`, `operation` (one operation page), `api-reference`, `scalar`, `mcp` and `postman` in `apps/docs/public/cli-preview/`, and the four the guide shows (`docs`, `scalar`, `mcp`, `postman`) in `apps/guide/public/cli-preview/`. A file whose bytes did not change is left alone, so an unchanged repository gives an empty `git status`.
- The program prints the SHA-256 of every file. Two runs on one machine give identical bytes. Different Chrome versions or operating systems can render text slightly differently; that shows up as a changed file, not a failure.
- The temporary project's output folder is `specemit`, the CLI's default, so the MCP view shows the paths a first-time user sees (`./specemit/mcp`). The capture fails if the home folder, the repository path or the temporary project path appears anywhere on a page (including the Scalar frame).

When a capture changes what is visible, update the alternative text on the page:

```html
<img class="preview-shot" src="/cli-preview/docs.png" width="1440" height="1000" loading="lazy" alt="…" />
```
