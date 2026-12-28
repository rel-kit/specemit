/**
 * Spec for the batched type-check of very large projects (issue #31), with the
 * real runner child process over Node platform services. A project is pushed
 * over `batchedCheckBytes` with a comment-only filler file, so the verifier
 * takes the batched path while the compiler has little to do. A valid project
 * passes; an error in an ordinary file and an error inside a large object
 * type, which the runner checks in slices, are each reported as a failed
 * type-check at the file and line where they are.
 */
import { describe, expect, it } from '@effect/vitest'
import * as Duration from 'effect/Duration'
import * as Effect from 'effect/Effect'
import { VerificationService } from '@specemit/sdk-generator-shared/verification.service'
import { makeVerificationLive } from '../../src/generator/artifact-workflows/verification'
import {
  batchedCheckBytes,
  batchedCheckLimit,
  needsBatchedCheck,
} from '../../src/generator/artifact-workflows/verification-batched'
import { NodeGeneratorPlatform } from '../../src/generator/effect-core/GeneratorPlatform.node'

/** Members of the generated operation map; enough to exceed one slice. */
const memberCount = 6000

/**
 * Build an operation map like `types/tree.ts`: one large object type.
 * @param badMember - Index of the member that names a missing type, if any.
 * @returns The file's source; member `n` is on line `n + 3`.
 */
const operationMap = (badMember?: number): string =>
  [
    "import type { Item } from './item'",
    'export type Operations = {',
    ...Array.from(
      { length: memberCount },
      (_, index) =>
        `  '/items/${index}': { req: ${index === badMember ? 'Missing' : 'Item'} }`,
    ),
    '}',
    '',
  ].join('\n')

/**
 * Build a project large enough for the batched check.
 * @param overrides - Files that replace the valid ones, by path.
 * @returns Project files in a stable order.
 */
const largeProject = (overrides: Readonly<Record<string, string>> = {}) =>
  Object.entries({
    'tsconfig.json': JSON.stringify({
      compilerOptions: { strict: true, noEmit: true, types: [] },
      include: ['src/**/*.ts'],
    }),
    'src/item.ts': 'export type Item = { id: number }\n',
    'src/value.ts': 'export const answer: number = 42\n',
    'src/map.ts': operationMap(),
    'src/filler.ts': `/* ${'x'.repeat(batchedCheckBytes)} */\nexport {}\n`,
    ...overrides,
  }).map(([path, content]) => ({ path, content }))

/**
 * Verify a project with the real verifier.
 * @param files - Project files.
 * @returns A lazy verification; fails with `ArtifactWorkflowError`.
 */
const verify = (
  files: ReadonlyArray<{ readonly path: string; readonly content: string }>,
) =>
  Effect.gen(function* () {
    const verification = yield* VerificationService
    yield* verification.verify(files)
  }).pipe(
    Effect.provide(makeVerificationLive(() => ({}), NodeGeneratorPlatform)),
  )

describe('batched type-check of very large projects', () => {
  it('is chosen by size and given more time unless the time was configured', () => {
    const scaled = {
      files: 1,
      bytes: batchedCheckBytes,
      duration: Duration.seconds(60),
      source: 'scaled',
    } as const
    expect(needsBatchedCheck(scaled)).toBe(true)
    expect(needsBatchedCheck({ ...scaled, bytes: batchedCheckBytes - 1 })).toBe(
      false,
    )
    expect(Duration.toSeconds(batchedCheckLimit(scaled).duration)).toBe(240)
    expect(
      Duration.toSeconds(
        batchedCheckLimit({ ...scaled, source: 'configured' }).duration,
      ),
    ).toBe(60)
  })

  it.live('a valid large project passes', () => verify(largeProject()), 120_000)

  it.live(
    'an error in an ordinary file is reported with its line',
    () =>
      Effect.gen(function* () {
        const error = yield* Effect.flip(
          verify(
            largeProject({
              'src/value.ts':
                "export const ok = 1\nexport const n: number = 'x'\n",
            }),
          ),
        )
        expect(error.code).toBe('MCP_TYPECHECK_FAILED')
        expect(error.message).toContain('value.ts:2 TS2322')
      }),
    120_000,
  )

  it.live(
    'an error inside a sliced object type is reported at its real line',
    () =>
      Effect.gen(function* () {
        const badMember = memberCount - 10
        const error = yield* Effect.flip(
          verify(largeProject({ 'src/map.ts': operationMap(badMember) })),
        )
        expect(error.code).toBe('MCP_TYPECHECK_FAILED')
        expect(error.message).toContain(`map.ts:${badMember + 3} TS2304`)
        expect(error.message).toContain('src/map.ts(')
      }),
    120_000,
  )
})
