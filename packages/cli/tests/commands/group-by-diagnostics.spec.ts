/**
 * Spec for what a run says about `--group-by tag` (issue 62 review). The
 * `sdk`, `docs` and `mcp` targets each parse the SDK's layout, so under
 * `generate` the `SDK_GROUPED_BY_TAG` note and the warning for a renamed
 * method used to appear once per target; a run reports each once. `mcp` on
 * its own did not surface the note of its embedded SDK at all.
 *
 * The contract has two `chat` operations and an untagged `/chat` operation
 * with the name of one of them, which lands in the `chat` class and is
 * renamed. The specs run the real commands with `--json` and read the
 * diagnostics of the result.
 */
import { expect, it, vi } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import {
  methodRenameCode,
  tagGroupingSummaryCode,
} from '@specemit/sdk-generator-shared/generator/generate/sdkGrouping.constants'
import { runCommand, tempDir, writeFiles } from '../support/harness'

/** These specs run real generators, so the limit is explicit and generous. */
vi.setConfig({ testTimeout: 180_000 })

/** One entry of the result's `diagnostics` array. */
type ResultDiagnostic = {
  /** Stable code of the finding. */
  readonly code: string
  /** `info`, `warning` or `error`. */
  readonly severity: string
  /** What the finding says. */
  readonly message: string
  /** Target whose generator raised the finding. */
  readonly target?: string
}

/**
 * Build one operation with a JSON object response.
 * @param operationId - Operation id.
 * @param tags - The operation's tags; none for an untagged operation.
 * @returns The operation object.
 */
const operation = (operationId: string, tags: ReadonlyArray<string> = []) => ({
  operationId,
  ...(tags.length > 0 ? { tags } : {}),
  responses: {
    '200': {
      description: 'OK',
      content: {
        'application/json': {
          schema: { type: 'object', properties: { ok: { type: 'boolean' } } },
        },
      },
    },
  },
})

/** Slack-like contract with an untagged operation that shares the `chat` class. */
const contract = JSON.stringify({
  openapi: '3.0.3',
  info: { title: 'Dotted', version: '1.0.0' },
  servers: [{ url: 'https://api.example.test' }],
  paths: {
    '/chat.postMessage': { post: operation('chat_postMessage', ['chat']) },
    '/chat.delete': { post: operation('chat_delete', ['chat']) },
    '/chat': { get: operation('chat_postMessage') },
  },
})

/**
 * Run a command with `--json` in a folder that holds the contract and a config.
 * @param config - Contents of `specemit.config.json`.
 * @param argv - Command and flags.
 * @returns A lazy Effect yielding the exit code and the diagnostics about the SDK's layout.
 */
const layoutDiagnostics = (config: string, ...argv: ReadonlyArray<string>) =>
  Effect.gen(function* () {
    const cwd = yield* tempDir
    yield* writeFiles(cwd, {
      'openapi.json': contract,
      'specemit.config.json': config,
    })
    const run = yield* runCommand([...argv, '--json'], { cwd, json: true })
    const all: ReadonlyArray<ResultDiagnostic> =
      JSON.parse(run.stdout).result?.diagnostics ?? []
    const diagnostics = all.filter(({ code }) =>
      [tagGroupingSummaryCode, methodRenameCode].includes(code),
    )
    return { code: run.code, diagnostics }
  })

it.effect('generate reports the grouping and a rename once per run', () =>
  Effect.gen(function* () {
    const { code, diagnostics } = yield* layoutDiagnostics(
      JSON.stringify({
        input: 'openapi.json',
        out: 'out',
        targets: ['sdk', 'docs', 'mcp'],
        sdk: { groupBy: 'tag' },
      }),
      'generate',
      '--yes',
    )
    expect(code).toBe(0)
    expect(diagnostics).toEqual([
      {
        code: methodRenameCode,
        severity: 'warning',
        message:
          'Resolved duplicate operation export name "chatPostMessage" as "chatPostMessage1".',
        target: 'sdk',
        pointer: '/paths/~1chat/get',
      },
      {
        code: tagGroupingSummaryCode,
        severity: 'info',
        message:
          'Grouped 2 of 3 operations by tag into 1 resource; 1 without a tag kept its path-based place.',
        target: 'sdk',
      },
    ])
  }),
)

it.effect('mcp --group-by tag reports how its embedded SDK was grouped', () =>
  Effect.gen(function* () {
    const config = JSON.stringify({ input: 'openapi.json', out: 'out' })
    const byTag = yield* layoutDiagnostics(config, 'mcp', '--group-by', 'tag')
    expect(byTag.code).toBe(0)
    expect(byTag.diagnostics).toEqual([
      {
        code: tagGroupingSummaryCode,
        severity: 'info',
        message:
          'Grouped 2 of 3 operations by tag into 1 resource; 1 without a tag kept its path-based place.',
        target: 'mcp',
      },
    ])
    const byPath = yield* layoutDiagnostics(config, 'mcp')
    expect(byPath.diagnostics).toEqual([])
  }),
)
