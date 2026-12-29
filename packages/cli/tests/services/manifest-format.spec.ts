/**
 * Spec for how the manifest's own formatting is reported (issue 67).
 * `formatManifestText` lays `specemit.manifest.json` out with the run's
 * `CodeFormatter`. When the formatter leaves the manifest as encoded, because
 * it is over the size limit or could not be parsed, the text is written as
 * encoded and the same `FORMAT_SKIPPED_LARGE` and `FORMAT_FAILED`
 * diagnostics the targets raise are returned, and `runDiagnostics` adds them
 * to a run's result after the targets' own.
 */
import { expect, it } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import { CodeFormatter } from '@specemit/sdk-generator-shared/formatting/code-formatter.service'
import type { FormatReport } from '@specemit/sdk-generator-shared/formatting/code-formatter.types'
import { runDiagnostics } from '../../src/commands/plan-diagnostics'
import { formatManifestText } from '../../src/manifest/manifest.format'

/** An encoded manifest, as `encodeManifest` writes short arrays. */
const encoded = '{\n  "tags": [\n    "pet"\n  ]\n}\n'

/**
 * A formatter that leaves every file as it is and reports why.
 * @param report - What the report says happened.
 * @returns A stand-in for `CodeFormatter` whose `formatFiles` returns its input with `report`.
 */
const leavingFiles = (report: Partial<FormatReport>) => ({
  ...CodeFormatter.disabled,
  formatFiles: <F>(files: ReadonlyArray<F>) =>
    Effect.succeed({
      files,
      report: {
        formatted: 0,
        untouched: 0,
        skippedBySize: [],
        failures: [],
        maxCharacters: 2_000_000,
        workers: 0,
        ...report,
      },
    }),
})

it.effect('formats the manifest and reports nothing when it succeeds', () =>
  Effect.gen(function* () {
    const { text, diagnostics } = yield* formatManifestText(encoded)
    expect(text).toBe('{\n  "tags": ["pet"]\n}\n')
    expect(diagnostics).toEqual([])
  }),
)

it.effect('reports a manifest that was too large to format', () =>
  Effect.gen(function* () {
    const { text, diagnostics } = yield* formatManifestText(encoded)
    expect(text).toBe(encoded)
    expect(diagnostics).toEqual([
      {
        code: 'FORMAT_SKIPPED_LARGE',
        severity: 'info',
        message:
          'Left 1 generated file unformatted because each is longer than 2,000,000 characters: specemit.manifest.json.',
      },
    ])
    expect(runDiagnostics([], diagnostics)).toEqual(diagnostics)
  }).pipe(
    Effect.provideService(
      CodeFormatter,
      leavingFiles({ skippedBySize: ['specemit.manifest.json'] }),
    ),
  ),
)

it.effect('reports a manifest the formatter could not parse', () =>
  Effect.gen(function* () {
    const { text, diagnostics } = yield* formatManifestText(encoded)
    expect(text).toBe(encoded)
    expect(diagnostics).toEqual([
      {
        code: 'FORMAT_FAILED',
        severity: 'warning',
        message:
          'Kept specemit.manifest.json as generated: Prettier could not format it (Unexpected token).',
      },
    ])
  }).pipe(
    Effect.provideService(
      CodeFormatter,
      leavingFiles({
        failures: [
          { path: 'specemit.manifest.json', message: 'Unexpected token' },
        ],
      }),
    ),
  ),
)
