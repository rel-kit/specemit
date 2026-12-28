/**
 * Spec for the verifier when its limits are reached (issue #26), with the real
 * compiler child process over Node platform services. A valid two-file
 * project passes under the default limit; the same project under an
 * artificially tiny `SPECEMIT_VERIFY_TIMEOUT` fails with
 * `MCP_TYPECHECK_TIMEOUT`, and under a tiny `SPECEMIT_VERIFY_MEMORY` with
 * `MCP_TYPECHECK_OUT_OF_MEMORY`, never with the type-error code.
 */
import { describe, expect, it } from '@effect/vitest'
import * as ConfigProvider from 'effect/ConfigProvider'
import * as Effect from 'effect/Effect'
import * as Layer from 'effect/Layer'
import { VerificationService } from '@specemit/sdk-generator-shared/verification.service'
import { makeVerificationLive } from '../../src/generator/artifact-workflows/verification'
import { NodeGeneratorPlatform } from '../../src/generator/effect-core/GeneratorPlatform.node'

/** A project that type-checks: the verify-limit fixture. */
const validProject = [
  {
    path: 'tsconfig.json',
    content: JSON.stringify({
      compilerOptions: { strict: true, noEmit: true, types: [] },
      include: ['src/**/*.ts'],
    }),
  },
  { path: 'src/index.ts', content: 'export const answer: number = 42\n' },
]

/**
 * Verify a project under a substituted environment.
 * @param environment - Variables visible to `Config` while the verifier Layer is built.
 * @param files - Project files.
 * @returns A lazy verification; fails with `ArtifactWorkflowError`.
 */
const verifyProject = (
  environment: Readonly<Record<string, string>>,
  files: ReadonlyArray<{ readonly path: string; readonly content: string }>,
) =>
  Effect.gen(function* () {
    const verification = yield* VerificationService
    yield* verification.verify(files)
  }).pipe(
    Effect.provide(
      makeVerificationLive(() => ({}), NodeGeneratorPlatform).pipe(
        Layer.provide(
          ConfigProvider.layer(ConfigProvider.fromUnknown(environment)),
        ),
      ),
    ),
  )

/**
 * Verify the valid project under a substituted environment.
 * @param environment - Variables visible to `Config` while the verifier Layer is built.
 * @returns A lazy verification; fails with `ArtifactWorkflowError`.
 */
const verifyWith = (environment: Readonly<Record<string, string>>) =>
  verifyProject(environment, validProject)

describe('verifier limits with the real compiler', () => {
  it.live(
    'a valid project passes under the default limit',
    () => verifyWith({}),
    60_000,
  )

  it.live(
    'a type error is still reported as a failed type-check',
    () =>
      Effect.gen(function* () {
        const error = yield* Effect.flip(
          verifyProject({}, [
            validProject[0]!,
            { path: 'src/index.ts', content: "export const n: number = 'x'\n" },
          ]),
        )
        expect(error.code).toBe('MCP_TYPECHECK_FAILED')
        expect(error.message).toContain('TS2322')
      }),
    60_000,
  )

  it.live(
    'a tiny time limit reports an incomplete verification, not a type error',
    () =>
      Effect.gen(function* () {
        const error = yield* Effect.flip(
          verifyWith({ SPECEMIT_VERIFY_TIMEOUT: '20 millis' }),
        )
        expect(error.code).toBe('MCP_TYPECHECK_TIMEOUT')
        expect(error.status).toBe(504)
        expect(error.message).toContain('20ms time limit')
        expect(error.message).toContain('set by SPECEMIT_VERIFY_TIMEOUT')
        expect(error.message).not.toContain('TS')
      }),
    60_000,
  )

  it.live(
    'a tiny compiler heap reports an incomplete verification, not a type error',
    () =>
      Effect.gen(function* () {
        const error = yield* Effect.flip(
          verifyWith({ SPECEMIT_VERIFY_MEMORY: '12' }),
        )
        expect(error.code).toBe('MCP_TYPECHECK_OUT_OF_MEMORY')
        expect(error.message).toContain('ran out of memory')
      }),
    60_000,
  )
})
