# Specemit guide

The developer guide: a Blume site of task guides. Pages are in `docs/`, one `meta.ts` per folder sets their order, and `blume.config.ts` holds the site settings. `bun run --cwd apps/guide dev` serves it on 4500; `bun run --cwd apps/guide check` runs the typecheck, link validation, the coverage test and the build.

## Contributing: preview screenshots and the walkthrough video

The guide's four preview images (Docs, Scalar, MCP, Postman) and the landing page's six views and video are generated from the Petstore fixture, never edited by hand.

### Regenerate the screenshots

```bash
bun run capture:cli-previews
```

It builds the CLI, generates every target from `packages/sdk-generator/fixtures/petstore-v3.json` into a temporary folder under the git-ignored `build/` directory, starts `specemit preview` on a free port in the 47000–48999 range and photographs each of the six views in light and dark at 1440×1000 (device scale factor 1) with the installed Google Chrome, headless and with its own throw-away profile. It stops Chrome and the server and deletes the temporary folder, whether it succeeds or fails.

- Needs Google Chrome (the macOS application path is the default; set `CHROME_PATH` for another Chrome or Chromium) and, for the build, a normal `bun install`. `CAPTURE_PREVIEW_PORT` fixes the preview port.
- Output: `<view>-light.png` and `<view>-dark.png` for `docs`, `sdk`, `api-reference`, `scalar`, `mcp` and `postman` in `apps/docs/public/cli-preview/`, and the four the guide shows (`docs`, `scalar`, `mcp`, `postman`) in `apps/guide/public/cli-preview/`. A file whose bytes did not change is left alone, so an unchanged repository gives an empty `git status`.
- The program prints the SHA-256 of every file. Two runs on one machine give identical bytes. Different Chrome versions or operating systems can render text slightly differently; that shows up as a changed file, not a failure.
- The temporary project's output folder is `specemit`, the CLI's default, so the SDK view shows the install command a first-time user sees (`npm install ./specemit/sdk`). The capture fails if the home folder, the repository path or the temporary project path appears anywhere on a page (including the Scalar frame).

A guide page shows both captures, and `theme.css` shows the one that matches Blume's theme (`data-theme` on the page). When a capture changes what is visible, update the alternative text on the page:

```html
<img class="preview-shot" data-preview-theme="light" src="/cli-preview/docs-light.png" width="1440" height="1000" loading="lazy" alt="…" />
<img class="preview-shot" data-preview-theme="dark" src="/cli-preview/docs-dark.png" width="1440" height="1000" loading="lazy" alt="…" />
```

### Re-render the walkthrough video

```bash
bun run render:cli-walkthrough
```

Run it after the screenshots. It copies the captures the film shows into `scripts/cli-walkthrough/` (a [HyperFrames](https://hyperframes.heygen.com) composition: `index.html`, `walkthrough.js`), writes `data.js` from `apps/docs/app/components/landing/cli-session.ts` and the transcripts in `scripts/cli-walkthrough/transcripts/`, renders it with the pinned `hyperframes` CLI (downloaded by `npx` on first use, plus a headless Chrome it manages itself) and writes `walkthrough.mp4` and `walkthrough-poster.png` to `apps/docs/public/cli-preview/`. The video is silent, 1600×1000, about 39 seconds and under 2 MB. It uses only real material: the interactive session and file list of a real `specemit` run, the output of a real `specemit preview`, and the screenshots above. If the CLI's prompts or output change, take a new transcript (see the notes in `scripts/cli-walkthrough/transcripts/`) instead of editing the film's text.
