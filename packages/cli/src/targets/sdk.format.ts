/**
 * The formatting step of the `sdk` target, by the value of `--format`.
 * `prettier` (the default) sends the planned files through the shared
 * `CodeFormatter` with specemit's fixed options; `none` returns them as
 * generated. `biome` keeps the earlier behaviour for projects that format with
 * Biome: the SDK target generates with `dryRun`, so the files are written to a
 * scoped temporary folder, the generator's `OutputProcessorService` runs the
 * user's `biome` command over it, and the contents are read back. The folder
 * is removed when the scope closes, including on failure or interruption.
 * Paths and file order never change.
 */
import * as Effect from 'effect/Effect'
import type * as FileSystem from 'effect/FileSystem'
import type * as Path from 'effect/Path'
import {
  ConfigurationService,
  initConfigsEffect,
} from '@specemit/sdk-generator-config'
import { OutputProcessorService } from '@specemit/sdk-generator-core/generator/effect-core/OutputProcessorService'
import type { SpecDiagnostic } from '../errors.types'
import { formatPlannedFiles, withPrettierFormatting } from './format-files'
import type { SdkDependencies, SdkTargetOptions } from './sdk.target.types'
import { formatFailed } from './target.failure'
import type { TargetFile } from './target.types'

/** No formatting notes: the files were left alone or formatted by an external tool. */
const noDiagnostics: ReadonlyArray<SpecDiagnostic> = []

/**
 * Format files with the user's Biome inside a temporary folder and return the result.
 * @param fs - Platform file system, captured by the target's Layer.
 * @param path - Platform path service.
 * @param files - Planned SDK files.
 * @returns The files with formatted contents; needs `OutputProcessorService` and fails with the platform, configuration or processor error, which the caller maps to `TargetFailed`.
 */
const formatWithBiome = Effect.fn('SdkTarget.formatWithBiome')(function* (
  fs: FileSystem.FileSystem,
  path: Path.Path,
  files: ReadonlyArray<TargetFile>,
) {
  const processor = yield* OutputProcessorService
  return yield* Effect.scoped(
    Effect.gen(function* () {
      const directory = yield* fs.makeTempDirectoryScoped({
        prefix: 'specemit-sdk-format-',
      })
      yield* Effect.forEach(
        files,
        (file) =>
          Effect.gen(function* () {
            const target = path.join(directory, file.path)
            yield* fs.makeDirectory(path.dirname(target), { recursive: true })
            yield* fs.writeFile(
              target,
              typeof file.content === 'string'
                ? new TextEncoder().encode(file.content)
                : file.content,
            )
          }),
        { discard: true },
      )
      const [config] = yield* initConfigsEffect(
        { input: {}, output: { path: directory, format: 'biome' } },
        false,
      )
      if (config) yield* processor.process(config)
      return yield* Effect.forEach(files, (file) =>
        fs
          .readFileString(path.join(directory, file.path))
          .pipe(Effect.map((content) => ({ path: file.path, content }))),
      )
    }),
  )
})

/**
 * Apply the SDK's `--format` choice to its planned files.
 * @param deps - Services captured by the target's Layer.
 * @param files - Planned SDK files, as generated.
 * @param format - `prettier`, `biome` or `none`.
 * @returns The files to verify and write, and the formatting diagnostics. `prettier` and `none` never fail; `biome` fails with `TargetFailed` (phase `format`) when the command is missing or exits non-zero.
 */
export const formatSdkFiles = Effect.fn('SdkTarget.format')(function* (
  deps: SdkDependencies,
  files: ReadonlyArray<TargetFile>,
  format: SdkTargetOptions['format'],
) {
  switch (format) {
    case 'none':
      return { files, diagnostics: noDiagnostics }
    case 'prettier':
      // An explicit `--format prettier` also applies when the configuration turns the run's formatting off.
      return yield* withPrettierFormatting(formatPlannedFiles('sdk', files))
    case 'biome': {
      const formatted = yield* formatWithBiome(deps.fs, deps.path, files).pipe(
        Effect.provide(deps.runtime.formatter),
        Effect.provide(ConfigurationService.layer),
        Effect.mapError(formatFailed('biome')),
      )
      return { files: formatted, diagnostics: noDiagnostics }
    }
  }
})
