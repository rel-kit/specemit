/**
 * Spec for names and failure reports found on public contracts. A Postman
 * collection that repeats one method and path in two folders is imported as
 * one operation tagged with both folders; `sdk --verify` and `docs` must
 * generate that operation once. A failed `--verify` reports a code named
 * after the target that ran (`SDK_TYPECHECK_FAILED`, with the MCP code kept
 * for `mcp`), and a generator that rejects its output lists at most twenty
 * issues followed by one summary entry.
 */
import { expect, it, vi } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import type { GenerationIssue } from '@specemit/sdk-generator-shared/types/issues'
import {
  issueFailure,
  maxFailureDiagnostics,
  targetCode,
  truncatedCode,
} from '../../src/targets/failure-diagnostics'
import { fixture, runCommand, snapshot, tempDir } from '../support/harness'
import { realSpawner, recordingSpawner } from '../support/spawner'

/** These specs run the real generator and `tsc`, so the limit is explicit: 180 s per test. */
vi.setConfig({ testTimeout: 180_000 })

const repeatedRequests = fixture(
  'artifact-workflows/postman-repeated-request-across-folders.json',
)

/**
 * Build blocking generator issues.
 * @param count - Number of issues.
 * @returns Issues with distinct messages, in order.
 */
const blockingIssues = (count: number): GenerationIssue[] =>
  Array.from({ length: count }, (_, index) => ({
    blocking: true,
    code: 'invalid-generated-artifact',
    message: `Duplicate identifier 'Name${index}'.`,
    severity: 'error',
  }))

it.effect(
  'sdk --verify generates a request repeated across Postman folders once',
  () =>
    Effect.gen(function* () {
      const cwd = yield* tempDir
      const run = yield* runCommand(
        ['sdk', repeatedRequests, '--verify', '-o', 'out'],
        { cwd, json: true, spawner: realSpawner },
      )
      expect(JSON.parse(run.stdout)).toMatchObject({ ok: true })
      const files = yield* snapshot(`${cwd}/out`)
      const declarations = Object.entries(files)
        .filter(([path]) => path.endsWith('.types.ts'))
        .flatMap(([, content]) => [
          ...content.matchAll(/^export type (\w+(?:Input|Response)) =/gm),
        ])
        .map((match) => match[1])
      // The two requests have different names ("Generate token" and
      // "Generate token for payouts"), so the one operation they merge into
      // is named from its method and path.
      expect(declarations).toEqual([
        'PostV1Oauth2TokenInput',
        'PostV1Oauth2TokenResponse',
      ])
    }),
)

it.effect('docs generates a request repeated across Postman folders', () =>
  Effect.gen(function* () {
    const cwd = yield* tempDir
    const run = yield* runCommand(['docs', repeatedRequests, '-o', 'out'], {
      cwd,
      json: true,
    })
    expect(JSON.parse(run.stdout)).toMatchObject({ ok: true })
  }),
)

it.effect.each([
  ['sdk', 'SDK_TYPECHECK_FAILED'],
  ['mcp', 'MCP_TYPECHECK_FAILED'],
] as const)('%s --verify failure reports %s', ([target, code]) =>
  Effect.gen(function* () {
    const cwd = yield* tempDir
    const run = yield* runCommand(
      [target, fixture('petstore-v3.json'), '--verify', '-o', 'out'],
      { cwd, json: true, spawner: recordingSpawner([], 2) },
    )
    expect(run.code).toBe(1)
    expect(
      JSON.parse(run.stdout).error.diagnostics.map(
        (diagnostic: { readonly code: string }) => diagnostic.code,
      ),
    ).toEqual([code])
  }),
)

it('renames only verifier codes, and only for other targets', () => {
  expect(targetCode('scalar', 'MCP_TYPECHECK_INTERRUPTED')).toBe(
    'SCALAR_TYPECHECK_INTERRUPTED',
  )
  expect(targetCode('sdk', 'MCP_SERVER_INVALID')).toBe('MCP_SERVER_INVALID')
  expect(targetCode('mcp', 'MCP_TYPECHECK_FAILED')).toBe('MCP_TYPECHECK_FAILED')
})

it('lists every issue of a short failure', () => {
  const issues = blockingIssues(maxFailureDiagnostics)
  const failure = issueFailure(issues, 'heading')
  expect(failure.diagnostics).toHaveLength(maxFailureDiagnostics)
  expect(failure.detail).toBe('heading')
})

it('caps a long failure and reports how many issues were left out', () => {
  const issues: GenerationIssue[] = [
    {
      blocking: false,
      code: 'note',
      message: 'A warning.',
      severity: 'warning',
    },
    ...blockingIssues(maxFailureDiagnostics + 4),
  ]
  const message = ['heading', ...issues.map(({ message }) => `- ${message}`)]
  const failure = issueFailure(issues, message.join('\n'))
  expect(failure.diagnostics).toHaveLength(maxFailureDiagnostics + 1)
  expect(new Set(failure.diagnostics.slice(0, -1).map((d) => d.code))).toEqual(
    new Set(['invalid-generated-artifact']),
  )
  expect(failure.diagnostics.at(-1)).toEqual({
    code: truncatedCode,
    severity: 'info',
    message: '5 more issues are not listed (25 in total).',
  })
  expect(failure.detail.split('\n')).toHaveLength(maxFailureDiagnostics + 2)
})
