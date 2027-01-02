/**
 * The `ConfigFile` service: finds, loads, validates and writes the CLI
 * configuration file. Discovery looks for `specemit.config.{ts,mts,js,mjs,json}`
 * in the `WorkingDirectory`; `--config` names a file explicitly. Loading goes
 * through c12 (TypeScript via jiti) with rc files, dotenv, package.json and
 * remote `extends` layers turned off, so only the named file is read. The
 * result is decoded with `SpecemitConfigSchema`, and any loader or schema
 * failure becomes `ConfigInvalid` naming the file and offending key (exit 2).
 * The Layer captures `FileSystem` and `Path` when built.
 */
import * as Context from 'effect/Context'
import * as Effect from 'effect/Effect'
import * as FileSystem from 'effect/FileSystem'
import * as Layer from 'effect/Layer'
import * as Option from 'effect/Option'
import * as Path from 'effect/Path'
import { observeOperation } from '@specemit/sdk-generator-shared/observability'
import { ConfigInvalid, OutputWriteFailed } from '../errors'
import { formatLikeRepository } from './config-file.format'
import { loadWithC12, selfEntry } from './config-file.load'
import type {
  ConfigFileShape,
  LoadConfigOptions,
  SpecemitConfig,
  WriteConfigOptions,
} from './config-file.types'
import { replaceFile } from './replace-file'
import { WorkingDirectory } from './working-directory'
export type * from './config-file.types'

/** File names tried, in order, when `--config` is not passed. */
const discoverable = ['ts', 'mts', 'js', 'mjs', 'json'].map(
  (extension) => `specemit.config.${extension}`,
)

/**
 * Render a configuration as a TypeScript or JSON file.
 * @param path - Destination; a `.json` extension writes plain JSON.
 * @param config - Answers to save.
 * @returns File contents ending with a newline.
 */
const renderConfig = (path: string, config: SpecemitConfig): string => {
  const body = JSON.stringify(config, null, 2)
  if (path.endsWith('.json')) return `${body}\n`
  return `import { defineConfig } from 'specemit'\n\nexport default defineConfig(${body})\n`
}

/**
 * Find the configuration file to load.
 * @param fs - Platform file system.
 * @param path - Platform path service.
 * @param explicit - The `--config` value, if any.
 * @param options - Whether a missing explicit file is allowed.
 * @returns The absolute and display paths, or none when nothing was found; `ConfigInvalid` for a missing explicit file.
 */
const locate = Effect.fn('ConfigFile.locate')(function* (
  fs: FileSystem.FileSystem,
  path: Path.Path,
  explicit: Option.Option<string>,
  options: LoadConfigOptions,
) {
  const cwd = yield* WorkingDirectory
  const candidates = Option.match(explicit, {
    onNone: () => discoverable,
    onSome: (file) => [file],
  })
  for (const candidate of candidates) {
    const absolute = path.resolve(cwd, candidate)
    if (yield* fs.exists(absolute).pipe(Effect.orElseSucceed(() => false)))
      return Option.some({ absolute, display: candidate })
  }
  if (Option.isSome(explicit) && !options.allowMissing)
    return yield* new ConfigInvalid({
      path: explicit.value,
      key: '(file)',
      detail: 'file not found',
    })
  return Option.none()
})

/**
 * Write a configuration file, creating its folder.
 * @param deps - Platform file system and path service.
 * @param file - Destination relative to the working directory.
 * @param config - Answers to save.
 * @param options - Whether to follow the repository's Prettier configuration and to replace the file in one step.
 * @returns A lazy write; `OutputWriteFailed` when the platform write fails.
 */
const writeConfig = Effect.fn('ConfigFile.write')(function* (
  { fs, path }: { fs: FileSystem.FileSystem; path: Path.Path },
  file: string,
  config: SpecemitConfig,
  options: WriteConfigOptions = { likeRepository: false, inOneStep: false },
) {
  const absolute = path.resolve(yield* WorkingDirectory, file)
  const rendered = renderConfig(file, config)
  const text = options.likeRepository
    ? yield* formatLikeRepository(absolute, rendered)
    : rendered
  const write = options.inOneStep
    ? replaceFile({ fs, path }, absolute, text)
    : fs.writeFileString(absolute, text)
  yield* fs.makeDirectory(path.dirname(absolute), { recursive: true }).pipe(
    Effect.andThen(write),
    Effect.mapError(
      (error) => new OutputWriteFailed({ path: file, detail: error.message }),
    ),
  )
})

/** Loads and writes `specemit.config.*`; see `ConfigFileShape`. */
export class ConfigFile extends Context.Service<ConfigFile, ConfigFileShape>()(
  'specemit/cli/ConfigFile',
  {
    make: Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem
      const path = yield* Path.Path

      /**
       * Load and validate the configuration file.
       * @param explicit - The `--config` value, if any.
       * @param options - Whether a missing explicit file is allowed.
       * @returns The file's path and validated contents, or an empty config when none exists; `ConfigInvalid` otherwise.
       */
      const load = Effect.fn('ConfigFile.load')(
        function* (
          explicit: Option.Option<string>,
          options: LoadConfigOptions = { allowMissing: false },
        ) {
          const found = yield* locate(fs, path, explicit, options)
          if (Option.isNone(found)) return { path: Option.none(), config: {} }
          const { absolute, display } = found.value
          const alias = yield* selfEntry(fs)
          const config = yield* loadWithC12(
            absolute,
            path.dirname(absolute),
            display,
            alias,
          )
          return { path: Option.some(found.value.display), config }
        },
        (effect) => observeOperation('ConfigFile.load', effect, 'Debug'),
      )

      const write: ConfigFileShape['write'] = (file, config, options) =>
        observeOperation(
          'ConfigFile.write',
          writeConfig({ fs, path }, file, config, options),
          'Debug',
        )

      return { load, write } satisfies ConfigFileShape
    }),
  },
) {
  /** Live Layer; needs the platform `FileSystem` and `Path`. */
  static readonly layer = Layer.effect(this, this.make)
}
