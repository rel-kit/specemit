/**
 * Spec for `specemit mcp` when an operation cannot become a tool (issue #14)
 * and when a selection exceeds the tool limit (issue #15). The server is
 * generated from the remaining operations, the skipped one is counted in the
 * `--json` summary, listed as a warning diagnostic and named on stderr;
 * `--strict` and `--operation` keep the failure. A selection of more than 500
 * operations fails even with `--allow-large`, stating the count and the flags
 * that narrow it.
 */
import { expect, it, vi } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import { fileURLToPath } from 'node:url'
import {
  readText,
  runCommand,
  snapshot,
  tempDir,
  writeFiles,
} from '../support/harness'
import { manyOperations } from '../support/specs'

/** These specs run the real MCP generator, so the limit is explicit: 120 s per test. */
vi.setConfig({ testTimeout: 120_000 })

/** Contract with one JSON operation and one whose only success response is binary. */
const binaryResponse = fileURLToPath(
  new URL(
    '../../../sdk-generator-mcp/tests/fixtures/binary-response-operation.json',
    import.meta.url,
  ),
)

/**
 * Create a working folder that holds the binary-response contract as `api.json`.
 * @returns The folder path; removed with the test scope.
 */
const workspace = Effect.gen(function* () {
  const cwd = yield* tempDir
  yield* writeFiles(cwd, { 'api.json': yield* readText(binaryResponse) })
  return cwd
})

it.effect(
  'skips the operation, reports it in --json and generates the rest',
  () =>
    Effect.gen(function* () {
      const cwd = yield* workspace
      const run = yield* runCommand(['mcp', 'api.json', '-o', 'out'], {
        cwd,
        json: true,
      })
      expect(run.code).toBe(0)
      const result = JSON.parse(run.stdout).result
      expect(result.targets[0].summary).toMatchObject({ tools: 1, skipped: 1 })
      expect(result.diagnostics).toEqual([
        {
          code: 'MCP_RESPONSE_MEDIA_TYPE_UNSUPPORTED',
          severity: 'warning',
          message: expect.stringContaining('Skipped GET /reports/{id}/content'),
          target: 'mcp',
          pointer: '/paths/~1reports~1{id}~1content/get',
          operationId: 'downloadReport',
        },
      ])
      const files = yield* snapshot(`${cwd}/out`)
      const tools =
        files['mcp/src/sdk/resources/reports/reports.tools.ts'] ?? ''
      expect(tools).toContain('listReports')
      expect(tools).not.toContain('downloadReport')
    }),
)

it.effect('names the skipped operation on stderr in plain output', () =>
  Effect.gen(function* () {
    const cwd = yield* workspace
    const run = yield* runCommand(['mcp', 'api.json', '-o', 'out'], { cwd })
    expect(run.code).toBe(0)
    expect(run.stderr).toContain(
      'warning: mcp: skipped 1 of 2 operations that cannot become tools:',
    )
    expect(run.stderr).toContain(
      '  - GET /reports/{id}/content: MCP_RESPONSE_MEDIA_TYPE_UNSUPPORTED',
    )
    expect(run.stderr).toContain('--strict fails instead of skipping')
  }),
)

it.effect('--strict and --operation keep the failure and write nothing', () =>
  Effect.gen(function* () {
    const cwd = yield* workspace
    const strict = yield* runCommand(
      ['mcp', 'api.json', '--strict', '-o', 'out'],
      { cwd },
    )
    const named = yield* runCommand(
      ['mcp', 'api.json', '--operation', 'downloadReport', '-o', 'out'],
      { cwd },
    )
    for (const run of [strict, named]) {
      expect(run.code).toBe(1)
      expect(run.stderr).toContain('MCP_RESPONSE_MEDIA_TYPE_UNSUPPORTED')
      expect(run.stderr).toContain('/paths/~1reports~1{id}~1content/get')
    }
    expect(yield* snapshot(`${cwd}/out`)).toEqual({})
  }),
)

it.effect(
  'more than 500 operations fail with the count and the narrowing flags',
  () =>
    Effect.gen(function* () {
      const cwd = yield* tempDir
      yield* writeFiles(cwd, { 'many.json': manyOperations(501) })
      const run = yield* runCommand(
        ['mcp', 'many.json', '--allow-large', '-o', 'out'],
        { cwd },
      )
      expect(run.code).toBe(1)
      expect(run.stderr).toContain('MCP_TOOL_LIMIT')
      expect(run.stderr).toContain(
        '501 operations are selected, but one MCP server holds at most 500 tools.',
      )
      expect(run.stderr).toContain(
        '--tag, --operation, --method, --read-only or --exclude-tag',
      )
      expect(run.stderr).toContain('500 is a fixed limit')
      const unacknowledged = yield* runCommand(
        ['mcp', 'many.json', '--exclude-operation', 'getItem0', '-o', 'out'],
        { cwd },
      )
      expect(unacknowledged.stderr).toContain('MCP_SELECTION_ACKNOWLEDGEMENT')
      expect(unacknowledged.stderr).toContain('Pass --allow-large')
    }),
)
