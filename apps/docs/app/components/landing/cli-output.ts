/**
 * What the CLI printed for the commands the landing page shows, recorded from
 * real runs on the Swagger Petstore fixture
 * (`packages/sdk-generator/fixtures/petstore-v3.json` saved as
 * `./openapi.yaml`) with `NO_COLOR=1`. Every line is the CLI's own; the only
 * edits are cuts: the opening line that repeats the command name is left out,
 * and any other gap is marked with `…`. `dryRun` is the run after one
 * operation's summary changed in the spec, with all five targets in
 * `specemit.config.ts`. Re-record them when the CLI's wording changes.
 */
import type { OutputLine, RecordedRun } from './cli-output.types'
export type * from './cli-output.types'

/**
 * Turn printed text into lines, colouring each by its leading mark.
 * @param text - Lines as printed; one leading `!` marks a result line and is dropped.
 * @returns One entry per line.
 */
const lines = (...text: ReadonlyArray<string>): ReadonlyArray<OutputLine> =>
  text.map((line) =>
    line.startsWith('!')
      ? { text: line.slice(1), tone: 'strong' }
      : { text: line, tone: /^ {2}[~+]/.test(line) ? 'change' : 'muted' },
  )

/** Recorded output by run. */
export const cliOutput: Readonly<
  Record<RecordedRun, ReadonlyArray<OutputLine>>
> = {
  inspect: lines(
    'Validating specification…',
    '!Swagger Petstore - OpenAPI 3.0 1.0.19',
    'Source: ./openapi.yaml (openapi-yaml 3.0.2)',
    'Operations: 19',
    'Schemas: 8',
    'Webhooks: 0',
    'Diagnostics: 0',
    '!Specification is valid.',
  ),
  generate: lines(
    'Validating specification…',
    'Generating sdk, docs, scalar, postman, mcp…',
    '!Wrote ./specemit',
    '  + sdk/README.md',
    '  + sdk/client.ts',
    '  …',
    '  + mcp/tsconfig.json',
    'Manifest: specemit/specemit.manifest.json',
    '!Done.',
  ),
  dryRun: lines(
    '!Would write ./specemit',
    '  …',
    '  ~ sdk/resources/pet/pet.ts',
    '  = sdk: 69 unchanged',
    '  ~ docs/reference/(api)/pet/find-pets-by-status.mdx',
    '  ~ docs/reference/index.mdx',
    '  = docs: 24 unchanged',
    '  …',
    '!Dry run: nothing was written.',
  ),
  mcpServe: lines(
    'Validating specification…',
    'Building MCP tools…',
    '!Serving 8 tools at http://127.0.0.1:8787/mcp',
    'MCP endpoint: http://127.0.0.1:8787/mcp',
    'Press Ctrl+C to stop.',
  ),
}
