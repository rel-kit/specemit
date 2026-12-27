# Transcripts

Real output of the built CLI, used by the walkthrough video. Nothing here is written by hand.

- `generated-files.txt`: the 152 `+ <path>` lines of the "Wrote ./specemit" note from a real interactive run of bare `specemit` on `packages/sdk-generator/fixtures/petstore-v3.json` (all five outputs, defaults), taken in phase 6 of the `add-specemit-cli` change. The prompts and answers of the same run are `apps/docs/app/components/landing/cli-session.ts`.
- `preview.txt`: the first five lines `specemit preview` prints when started with its default port (`BROWSER=none NO_COLOR=1 specemit preview specemit`), from a real run in a project generated with the command above. The lines after them are the Blume dev server's own log.

To take them again, build the CLI (`bun run --cwd packages/cli build`), generate into a folder inside the repository's git-ignored `build/` directory (Blume must resolve from there), run `node packages/cli/dist/bin.js preview <out>`, copy the output and stop the server with Ctrl+C.
