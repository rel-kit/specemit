/**
 * The `SpecSource` service: turns a specification reference (file path,
 * `http(s)` URL or `-` for stdin) into the one validated OpenAPI 3.1 document
 * every target receives. It reads the bytes with the size cap, retries a URL
 * once with a masked header when it answers 401/403 and the run is interactive,
 * bundles external `$ref`s unless `--no-bundle`, and canonicalizes through the
 * product facade. Unreachable input fails with `SpecUnreachable` and unusable
 * input with `SpecInvalid` (both exit 3). Header values stay `Redacted` and
 * live only in memory; no failure message is built from them. The Layer
 * captures the platform file system, HTTP client, stdio and the run's
 * `Prompter` when built.
 */
import * as Context from 'effect/Context'
import * as Effect from 'effect/Effect'
import * as FileSystem from 'effect/FileSystem'
import * as HttpClient from 'effect/http/HttpClient'
import * as Layer from 'effect/Layer'
import * as Path from 'effect/Path'
import * as Stdio from 'effect/Stdio'
import { sha256 } from '@specemit/sdk-generator-shared/generator/artifact-workflows/hash'
import { artifactLimits } from '@specemit/sdk-generator-shared/generator/artifact-workflows/types'
import { observeOperation } from '@specemit/sdk-generator-shared/observability'
import { Prompter } from './prompter.service'
import { prepareContent } from './spec-source.bundle'
import { canonicalize } from './spec-source.canonical'
import { readRaw } from './spec-source.fetch'
import { refReader } from './spec-source.refs'
import { classifyReference, sourceLabel } from './spec-source.origin'
import type {
  LoadOptions,
  SpecSourceDeps,
  SpecSourceLimitsShape,
  SpecSourceShape,
} from './spec-source.types'
import { WorkingDirectory } from './working-directory'
export type * from './spec-source.types'

/** Input size limit; defaults to the hosted upload limit (50 MiB). */
class SpecSourceLimits extends Context.Reference<SpecSourceLimitsShape>(
  'specemit/cli/SpecSourceLimits',
  { defaultValue: () => ({ maxBytes: artifactLimits.uploadBytes }) },
) {}

/** Loads specifications; see `SpecSourceShape`. */
export class SpecSource extends Context.Service<SpecSource, SpecSourceShape>()(
  'specemit/cli/SpecSource',
  {
    make: Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem
      const path = yield* Path.Path
      const client = yield* HttpClient.HttpClient
      const stdio = yield* Stdio.Stdio
      const prompter = yield* Prompter

      const deps: SpecSourceDeps = { fs, client, stdio, prompter }

      /**
       * Read, bundle and canonicalize one specification.
       * @param reference - File path, `http(s)` URL or `-`, relative paths resolved against `WorkingDirectory`.
       * @param options - Headers, timeout and bundling.
       * @returns The loaded specification with the raw-bytes hash; `SpecUnreachable`, `SpecInvalid` or a prompt failure otherwise.
       */
      const load = Effect.fn('SpecSource.load')(
        function* (reference: string, options: LoadOptions) {
          const cwd = yield* WorkingDirectory
          const { maxBytes } = yield* SpecSourceLimits
          const origin = classifyReference(reference, (file) =>
            path.resolve(cwd, file),
          )
          const raw = yield* readRaw(deps, origin, options, maxBytes)
          const reader = refReader(deps, origin, raw.headers, options, maxBytes)
          const prepared = yield* prepareContent(
            origin,
            raw.bytes,
            options.bundle,
            reader,
          )
          const canonical = yield* canonicalize(sourceLabel(origin), prepared)
          return { origin, rawSha256: sha256(raw.bytes), canonical }
        },
        (effect) => observeOperation('SpecSource.load', effect, 'Debug'),
      )

      return { load } satisfies SpecSourceShape
    }),
  },
) {
  /** Live Layer; needs the platform services and the run's `Prompter`. */
  static readonly layer = Layer.effect(this, this.make)
}
