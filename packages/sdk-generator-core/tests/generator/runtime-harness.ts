/**
 * Harness for the generated runtime specs (form and query encoding, multipart
 * files, response bodies, headers and redirects). It generates the SDK for one
 * fixture under `tests/fixtures/openapi`, writes the TypeScript files to a
 * scoped folder under `tests/__generated__` (through `writeGeneratedSdk` of
 * the schema harness) and imports the generated `index.ts`. The specs then call real generated
 * methods against `recordingFetch`, a stubbed `fetch` that records each
 * request and answers with whatever the spec chooses, and assert on the
 * request sent or the value returned. The folder is removed when the scope
 * closes.
 */
import { pathToFileURL } from 'node:url'
import * as Effect from 'effect/Effect'
import * as Layer from 'effect/Layer'
import * as Path from 'effect/Path'
import { NodeGeneratorPlatform } from '../../src/generator/effect-core/GeneratorPlatform.node'
import {
  contentOf,
  generateFixture,
  rendering,
} from './generated-names-harness'
import { writeGeneratedSdk } from './generated-schemas-harness'
import type {
  GeneratedApiError,
  GeneratedInputError,
  GeneratedRuntime,
  Resolved,
  RuntimeConfig,
  RuntimeSdkModule,
  SentRequest,
  Settled,
} from './runtime-harness.types'
export type * from './runtime-harness.types'
export type * from './runtime-harness.sdk.types'

/** Base URL every spec configures; requests never leave the process. */
export const baseUrl = 'https://example.test'

/**
 * Build a `fetch` replacement that records requests.
 * @param respond - Chooses the response for each recorded request.
 * @returns The stub and the requests it has seen, in order.
 */
export const recordingFetch = (respond: (request: SentRequest) => Response) => {
  const requests: SentRequest[] = []
  const fetch = (url: string, init: RequestInit): Promise<Response> => {
    const request: SentRequest = {
      url,
      method: init.method ?? 'GET',
      headers: new Headers(init.headers),
      body: init.body,
      redirect: init.redirect,
    }
    requests.push(request)
    return Promise.resolve(respond(request))
  }
  return { fetch, requests }
}

/**
 * Build a generated client whose requests are recorded.
 * @typeParam Sdk - Shape of the entry object generated from the fixture.
 * @param module - Imported generated module.
 * @param respond - Chooses the response for each recorded request.
 * @param config - Client options besides the base URL and the stubbed transport.
 * @returns The client and the requests it has sent, in order.
 */
export const recordingSdk = <Sdk>(
  module: RuntimeSdkModule<Sdk>,
  respond: (request: SentRequest) => Response,
  config: Omit<RuntimeConfig, 'baseUrl' | 'fetch'> = {},
) => {
  const { fetch, requests } = recordingFetch(respond)
  return { sdk: new module.default({ ...config, baseUrl, fetch }), requests }
}

/**
 * Capture how a generated call settles.
 * @param call - Starts the call.
 * @returns A lazy Effect yielding the resolved value or the rejection; it never
 * fails. A rejection is the SDK's API error, or a `ZodError` when the input
 * did not pass the method's validator and no request was sent.
 */
export const settle = (call: () => Promise<Resolved>) =>
  Effect.promise(
    (): Promise<Settled> =>
      call().then(
        (value) => ({ value, error: undefined, invalid: undefined }),
        (cause: GeneratedApiError | GeneratedInputError) =>
          'issues' in cause
            ? { value: undefined, error: undefined, invalid: cause }
            : { value: undefined, error: cause, invalid: undefined },
      ),
  )

/**
 * Generate a fixture SDK, write it to disk and import its entry module.
 * @typeParam Sdk - Shape of the entry object generated from the fixture.
 * @param fixture - File name under `tests/fixtures/openapi`.
 * @returns A lazy scoped Effect yielding the module and a reader for the
 * generated text; needs `FileSystem`, `Path`, the generator and a `Scope`
 * that removes the files.
 */
export const importRuntimeSdk = <Sdk>(fixture: string) =>
  Effect.gen(function* () {
    const path = yield* Path.Path
    const { files } = yield* generateFixture(fixture)
    const root = yield* writeGeneratedSdk(files, 'runtime-')
    const entry = pathToFileURL(path.join(root, 'index.ts')).href
    const module: RuntimeSdkModule<Sdk> = yield* Effect.promise(
      () => import(/* @vite-ignore */ entry),
    )
    const generated: GeneratedRuntime<Sdk> = {
      module,
      source: (filePath) => contentOf(files, filePath),
    }
    return generated
  }).pipe(Effect.withSpan('test.importRuntimeSdk'))

/**
 * Run a spec body against one generated SDK and remove its files afterwards.
 * @typeParam Sdk - Shape of the entry object generated from the fixture.
 * @param fixture - File name under `tests/fixtures/openapi`.
 * @param use - Spec body receiving the imported module and generated text.
 * @returns A lazy Effect with the generator, platform and scope provided.
 */
export const withRuntimeSdk = <Sdk>(
  fixture: string,
  use: (generated: GeneratedRuntime<Sdk>) => Effect.Effect<void>,
) =>
  importRuntimeSdk<Sdk>(fixture).pipe(
    Effect.flatMap(use),
    Effect.scoped,
    Effect.provide(Layer.merge(NodeGeneratorPlatform, rendering)),
  )
