/**
 * Loading one configuration file for `ConfigFile`. c12 (TypeScript through
 * jiti) reads the file with rc files, dotenv, package.json and remote
 * `extends` layers turned off; `import { defineConfig } from 'specemit'` is
 * aliased to this package's own entry so a config written by `init` loads even
 * where `specemit` is not installed (an unresolved import also crashes Bun
 * 1.3.10 inside jiti instead of failing). The export is decoded with
 * `SpecemitConfigSchema`; any failure is `ConfigInvalid` naming the key.
 */
import { loadConfig } from 'c12'
import * as Effect from 'effect/Effect'
import type * as FileSystem from 'effect/FileSystem'
import * as Option from 'effect/Option'
import * as Schema from 'effect/Schema'
import { fileURLToPath } from 'node:url'
import { ConfigInvalid } from '../errors'
import { SpecemitConfigSchema } from './config.schemas'

/**
 * Where this package's `defineConfig` entry is: `index.js` beside the built
 * bundle, or `src/index.ts` when running from source (specs).
 */
const selfEntryCandidates = [
  new URL('./index.js', import.meta.url),
  new URL('../index.ts', import.meta.url),
].map((url) => fileURLToPath(url))

/**
 * Find this package's `defineConfig` entry.
 * @param fs - Platform file system.
 * @returns Its absolute path, or none when neither candidate exists.
 */
export const selfEntry = Effect.fn('ConfigFile.selfEntry')(function* (
  fs: FileSystem.FileSystem,
) {
  for (const candidate of selfEntryCandidates)
    if (yield* fs.exists(candidate).pipe(Effect.orElseSucceed(() => false)))
      return Option.some(candidate)
  return Option.none<string>()
})

/**
 * Turn a schema message's `at ["a"]["b"][1]` suffix into `a.b[1]`.
 * @param message - Formatted schema error.
 * @returns The dotted key, or `(root)` when the message names no path.
 */
const offendingKey = (message: string): string => {
  const match = /at ((?:\[[^\]]+\])+)/.exec(message)
  if (!match?.[1]) return '(root)'
  return match[1].replace(/\["([^"]+)"\]/g, '.$1').replace(/^\./, '')
}

/**
 * Keys older versions accepted. A configuration that still has one needs the
 * key deleted, which the schema's own message does not say.
 */
const removedKeys: ReadonlySet<string> = new Set([
  'docs.basePath',
  'docs.blumeConfig',
])

/**
 * Explain a schema failure.
 * @param key - Offending key in dotted form.
 * @param message - Formatted schema error.
 * @returns What is wrong with the key, on one line.
 */
const explain = (key: string, message: string): string =>
  removedKeys.has(key)
    ? 'this option was removed; delete it'
    : message.split('\n')[0] ?? message

/**
 * Validate a loaded object, naming the first offending key.
 * @param display - Path shown in errors.
 * @returns A decoder from the untrusted export to the validated configuration.
 */
const decodeConfig = (display: string) => {
  const decode = Schema.decodeUnknownEffect(SpecemitConfigSchema)
  return (raw: Parameters<typeof decode>[0]) =>
    decode(raw, { onExcessProperty: 'error' }).pipe(
      Effect.mapError((error) => {
        const key = offendingKey(error.message)
        return new ConfigInvalid({
          path: display,
          key,
          detail: explain(key, error.message),
        })
      }),
    )
}

/**
 * Load one file with c12, isolated from rc files, dotenv and remote layers, and validate it.
 * @param file - Absolute file path.
 * @param directory - Folder holding the file; c12 resolves relative imports from it.
 * @param display - Path shown in errors.
 * @param alias - Path of this package's `defineConfig` entry, when found.
 * @returns The validated configuration; `ConfigInvalid` when loading or validation fails.
 */
export const loadWithC12 = (
  file: string,
  directory: string,
  display: string,
  alias: Option.Option<string>,
) =>
  Effect.tryPromise({
    try: () =>
      loadConfig({
        // Resolve `import { defineConfig } from 'specemit'` to this CLI even
        // when the project has not installed it (for example under `npx`).
        ...Option.match(alias, {
          onNone: () => ({}),
          onSome: (entry) => ({ jitiOptions: { alias: { specemit: entry } } }),
        }),
        name: 'specemit',
        cwd: directory,
        configFile: file,
        rcFile: false,
        globalRc: false,
        dotenv: false,
        packageJson: false,
        envName: false,
        extend: false,
      }),
    catch: (cause) =>
      new ConfigInvalid({
        path: display,
        key: '(file)',
        detail: cause instanceof Error ? cause.message : String(cause),
      }),
  }).pipe(Effect.flatMap((result) => decodeConfig(display)(result.config)))
