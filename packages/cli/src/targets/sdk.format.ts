/**
 * Formats planned SDK files with the generator's own formatter step. The SDK
 * target generates with `dryRun`, so the generator never writes or formats; to
 * honour `--format` the files are written to a scoped temporary folder, the
 * generator's `OutputProcessorService` (prettier or biome, run as a child
 * process) formats that folder, and the contents are read back. The folder is
 * removed when the scope closes, including on failure or interruption. Paths
 * and file order are unchanged.
 */
import * as Effect from 'effect/Effect'
import type * as FileSystem from 'effect/FileSystem'
import type * as Path from 'effect/Path'
import { initConfigsEffect } from '@specemit/sdk-generator-config'
import { OutputProcessorService } from '@specemit/sdk-generator-core/generator/effect-core/OutputProcessorService'
import type { TargetFile } from './target.types'

/**
 * Format files in place inside a temporary folder and return the result.
 * @param fs - Platform file system, captured by the target's Layer.
 * @param path - Platform path service.
 * @param files - Planned SDK files; contents are strings.
 * @param formatter - The formatter to run.
 * @returns The files with formatted contents; needs `OutputProcessorService` and fails with the platform, configuration or processor error, which the target maps to `TargetFailed`.
 */
export const formatSdkFiles = Effect.fn('SdkTarget.format')(function* (
  fs: FileSystem.FileSystem,
  path: Path.Path,
  files: ReadonlyArray<TargetFile>,
  formatter: 'prettier' | 'biome',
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
        { input: {}, output: { path: directory, format: formatter } },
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
