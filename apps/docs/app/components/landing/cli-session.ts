/**
 * The interactive session the hero's terminal block shows, transcribed from a
 * real run of bare `specemit` (CLI 0.1.0, `@clack/prompts`) on the Swagger
 * Petstore fixture (`packages/sdk-generator/fixtures/petstore-v3.json` saved
 * as `./openapi.yaml`), choosing all five outputs and accepting the defaults.
 * The run's text is in
 * `openspec/changes/archive/2026-11-24-add-specemit-cli/evidence/phase-6/interactive-session.txt`.
 * Prompts, answers, spinner labels and the closing
 * line are the CLI's own words; the only edit is the result note's file list,
 * abridged to its first two lines and its last (the run wrote 152 files) with
 * `…` marking the gap. The rail and box are drawn by the component, not by
 * box-drawing characters, so they align in any font.
 */
import type { SessionItem } from './cli-session.types'
export type * from './cli-session.types'

/** The whole session, top to bottom. */
export const cliSession: ReadonlyArray<SessionItem> = [
  { kind: 'intro', text: 'specemit generate' },
  {
    kind: 'step',
    text: 'Where is your OpenAPI spec?',
    answer: './openapi.yaml',
  },
  {
    kind: 'step',
    text: 'What should Specemit generate?',
    answer: 'sdk, docs, scalar, postman, mcp',
  },
  {
    kind: 'step',
    text: 'Where should Specemit write the output?',
    answer: './specemit',
  },
  { kind: 'step', text: 'Validating specification' },
  {
    kind: 'step',
    text: 'Package name for the SDK?',
    answer: 'swagger-petstore-openapi-3-0-sdk',
  },
  { kind: 'step', text: 'Generating sdk, docs, scalar, postman, mcp' },
  {
    kind: 'note',
    title: 'generate',
    lines: [
      { text: 'Wrote ./specemit', tone: 'strong' },
      { text: '  + sdk/README.md', tone: 'muted' },
      { text: '  + sdk/client.ts', tone: 'muted' },
      { text: '  …', tone: 'muted' },
      { text: '  + mcp/tsconfig.json', tone: 'muted' },
      { text: 'Manifest: specemit/specemit.manifest.json', tone: 'strong' },
    ],
  },
  {
    kind: 'step',
    text: 'Save these answers to specemit.config.ts?',
    answer: 'Yes',
  },
  { kind: 'outro', text: 'Done. Saved specemit.config.ts.' },
]
