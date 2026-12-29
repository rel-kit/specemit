/**
 * Spec for `specemit mcp` on a contract with deprecated operations and no
 * `operationId`s (issue 50), and for the default project name (issue 52).
 * Deprecated operations used to vanish with `skipped: 0`; they are now
 * counted, reported once with the flag that includes them, and named on
 * stderr once, and only when some were left out. The project is named after the API title unless `--name` is given.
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

/** These specs run the real MCP generator, so the limit is explicit: 120 s per test. */
vi.setConfig({ testTimeout: 120_000 })

/** Contract with six live operations, two deprecated ones and the title `Tools without operation ids`. */
const contract = fileURLToPath(
  new URL(
    '../../../sdk-generator-mcp/tests/fixtures/tools-without-operation-ids.json',
    import.meta.url,
  ),
)

/**
 * Create a working folder that holds the contract as `api.json`.
 * @returns The folder path; removed with the test scope.
 */
const workspace = Effect.gen(function* () {
  const cwd = yield* tempDir
  yield* writeFiles(cwd, { 'api.json': yield* readText(contract) })
  return cwd
})

it.effect('counts deprecated operations and names --include-deprecated', () =>
  Effect.gen(function* () {
    const cwd = yield* workspace
    const run = yield* runCommand(['mcp', 'api.json', '-o', 'out'], {
      cwd,
      json: true,
    })
    expect(run.code).toBe(0)
    const result = JSON.parse(run.stdout).result
    expect(result.targets[0].summary).toMatchObject({ tools: 6, skipped: 2 })
    expect(result.diagnostics).toContainEqual({
      code: 'MCP_DEPRECATED_OPERATIONS_SKIPPED',
      severity: 'info',
      message:
        '2 deprecated operations were left out of the tools (GET /legacy, DELETE /legacy). Pass --include-deprecated to generate tools for them.',
      target: 'mcp',
      pointer: '/paths/~1legacy/get',
    })
  }),
)

it.effect('says so on stderr and generates them when asked', () =>
  Effect.gen(function* () {
    const cwd = yield* workspace
    const plain = yield* runCommand(['mcp', 'api.json', '-o', 'out'], { cwd })
    const notice = 'mcp: 2 deprecated operations were left out of the tools'
    expect(plain.stderr.split(notice)).toHaveLength(2)
    const included = yield* runCommand(
      ['mcp', 'api.json', '-o', 'included', '--include-deprecated'],
      { cwd },
    )
    expect(included.stderr).not.toContain('deprecated')
    const all = yield* runCommand(
      ['mcp', 'api.json', '-o', 'all', '--include-deprecated'],
      { cwd, json: true },
    )
    const result = JSON.parse(all.stdout).result
    expect(result.targets[0].summary).toMatchObject({ tools: 8, skipped: 0 })
    expect(JSON.stringify(result.diagnostics)).not.toContain(
      'MCP_DEPRECATED_OPERATIONS_SKIPPED',
    )
  }),
)

it.effect('names the project after the API title unless --name is given', () =>
  Effect.gen(function* () {
    const cwd = yield* workspace
    yield* runCommand(['mcp', 'api.json', '-o', 'out'], { cwd })
    yield* runCommand(['mcp', 'api.json', '-o', 'named', '--name', 'tools'], {
      cwd,
    })
    const derived = yield* snapshot(`${cwd}/out`)
    const named = yield* snapshot(`${cwd}/named`)
    expect(JSON.parse(derived['mcp/package.json'] ?? '{}').name).toBe(
      'tools-without-operation-ids-mcp',
    )
    expect(derived['mcp/src/server.ts']).toContain(
      "name: 'tools-without-operation-ids-mcp'",
    )
    expect(JSON.parse(named['mcp/package.json'] ?? '{}').name).toBe('tools')
  }),
)
