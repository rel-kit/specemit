/**
 * Spec for generator warnings in the `sdk` and `docs` results. The fixture
 * contract carries keywords the SDK generator cannot express exactly (`not`,
 * `patternProperties`, response `links`, `callbacks`). Both commands succeed,
 * `sdk --verify` type-checks the output, and the JSON result lists each
 * widened location as a `warning` with its code, target and JSON Pointer.
 */
import { fileURLToPath } from 'node:url'
import { expect, it, vi } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import { runCommand, tempDir } from '../support/harness'
import { realSpawner } from '../support/spawner'

/** These specs run the real generator and `tsc`, so the limit is explicit: 180 s per test. */
vi.setConfig({ testTimeout: 180_000 })

/** Contract owned by the core generator's specs. */
const contract = fileURLToPath(
  new URL(
    '../../../sdk-generator-core/tests/fixtures/openapi/narrowing-and-annotation-keywords.json',
    import.meta.url,
  ),
)

/** One entry of the result's `diagnostics` array. */
type ResultDiagnostic = {
  /** Stable code of the finding. */
  readonly code: string
  /** `info`, `warning` or `error`. */
  readonly severity: string
  /** Target whose generator raised the finding; absent for specification findings. */
  readonly target?: string
  /** JSON Pointer into the contract, when the generator knows the location. */
  readonly pointer?: string
}

/**
 * Run a generating command with `--json` and read its diagnostics.
 * @param argv - Command and flags; the contract and output folder are appended.
 * @returns The exit code and the diagnostics of the JSON result.
 */
const diagnosticsOf = (...argv: ReadonlyArray<string>) =>
  Effect.gen(function* () {
    const cwd = yield* tempDir
    const run = yield* runCommand([...argv, contract, '-o', 'out'], {
      cwd,
      json: true,
      // `--verify` starts a real `node` child process running `tsc`.
      spawner: realSpawner,
    })
    const diagnostics: ReadonlyArray<ResultDiagnostic> =
      JSON.parse(run.stdout).result?.diagnostics ?? []
    return { code: run.code, diagnostics }
  })

it.effect('sdk --verify succeeds and reports widened schemas as warnings', () =>
  Effect.gen(function* () {
    const { code, diagnostics } = yield* diagnosticsOf('sdk', '--verify')
    expect(code).toBe(0)
    expect(diagnostics).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: 'unsupported-schema-feature',
          severity: 'warning',
          target: 'sdk',
          pointer: '/components/schemas/Firewall/not',
        }),
        expect.objectContaining({
          code: 'SCHEMA_INPUT_CONSTRAINT_NOT_ENFORCED',
          severity: 'warning',
          target: 'sdk',
          pointer:
            '/components/schemas/Firewall/properties/labels/patternProperties',
        }),
        expect.objectContaining({
          code: 'unsupported-operation-feature',
          severity: 'warning',
          pointer: '/paths/~1firewalls/post/responses/200/links',
        }),
      ]),
    )
  }),
)

it.effect('docs succeeds and reports the parser warnings', () =>
  Effect.gen(function* () {
    const { code, diagnostics } = yield* diagnosticsOf('docs')
    expect(code).toBe(0)
    expect(diagnostics).toContainEqual(
      expect.objectContaining({
        code: 'unsupported-schema-feature',
        severity: 'warning',
        target: 'docs',
        pointer: '/components/schemas/Firewall/not',
      }),
    )
  }),
)
