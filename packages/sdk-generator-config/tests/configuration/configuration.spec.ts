import { describe, expect, it } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import * as Layer from 'effect/Layer'
import * as Result from 'effect/Result'
import { mkdtemp, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { ConfigurationService, initConfigsEffect } from '../../src'
import type {
  UserConfig,
  Config,
} from '@specemit/sdk-generator-shared/types/config'

/**
 * Serialize process-global c12 discovery fixtures and restore both environment and directory.
 * @param run - Lazy regression workflow executed in the temporary discovery directory.
 * @returns Its result after all fixture resources and process settings are restored.
 * @typeParam A - Successful value preserved by this declaration.
 * @typeParam E - Typed failure preserved by this declaration.
 * @typeParam R - Required service environment preserved by this declaration.
 */
const inConfigDirectory = <A, E, R>(
  run: (directory: string) => Effect.Effect<A, E, R>,
) =>
  Effect.scoped(
    Effect.gen(function* () {
      const directory = yield* Effect.acquireRelease(
        Effect.promise(async () => {
          const previous = { cwd: process.cwd(), env: process.env.NODE_ENV }
          const directory = await mkdtemp(
            path.join(tmpdir(), 'specemit-c12-test-'),
          )
          process.chdir(directory)
          process.env.NODE_ENV = 'test'
          return { directory, previous }
        }),
        ({ directory, previous }) =>
          Effect.promise(async () => {
            process.chdir(previous.cwd)
            if (previous.env === undefined) delete process.env.NODE_ENV
            else process.env.NODE_ENV = previous.env
            await rm(directory, { recursive: true, force: true })
          }),
      )
      return yield* run(directory.directory)
    }),
  )

/**
 * Write a trusted executable config fixture through the filesystem boundary.
 * @param filename - Fixture basename in the owned temporary directory.
 * @param source - Complete TypeScript configuration module.
 * @returns Lazy completion after the file is available to c12 discovery.
 */
const writeConfig = (filename: string, source: string) =>
  Effect.promise(() => writeFile(filename, source))

/** Base options intentionally exercise normalization without parsing an SDK contract. */
const base: UserConfig = { input: { openapi: '3.1.0' }, output: 'generated' }

/**
 * Resolve with a newly acquired c12 Layer so discovery remains fresh.
 * @param input - Input accepted by this domain boundary; normalization and validation follow the declared contract.
 * @param loadFromFile - Whether c12 may discover and execute configuration modules; canonical workflows disable it.
 * @returns The computed result under the existing regression verification contract.
 */
const resolve = (input: UserConfig, loadFromFile = true) =>
  initConfigsEffect(input, loadFromFile).pipe(
    Effect.provide(ConfigurationService.layer),
  )

describe('c12 compatibility', () => {
  it.live(
    'discovers the default file and preserves shallow programmatic precedence',
    () =>
      inConfigDirectory(() =>
        Effect.gen(function* () {
          yield* writeConfig(
            'openapi-ts.config.ts',
            `export default { input: { swagger: '2.0' }, output: 'file-output', client: 'axios', debug: true, types: { enums: 'typescript', dates: true } }`,
          )
          const [config] = yield* resolve({ ...base, types: { dates: false } })
          expect(config?.client.name).toBe('axios')
          expect(config?.input).toEqual(base.input)
          expect(config?.debug).toBe(true)
          expect(config?.types.dates).toBe(false)
          expect(config?.types.enums).toBe(false)
          expect(Object.isFrozen(config?.types)).toBe(true)
        }),
      ),
  )

  it.live('loads explicit filenames and async executable exports', () =>
    inConfigDirectory((directory) =>
      Effect.gen(function* () {
        yield* writeConfig(
          'custom.config.ts',
          `export default async () => ({ input: { openapi: '3.1.0' }, output: 'async-output', client: 'node' })`,
        )
        const [config] = yield* resolve({
          configFile: path.join(directory, 'custom.config.ts'),
        } as UserConfig)
        expect(config?.client.name).toBe('node')
        expect(config?.output.path).toBe(
          path.join(process.cwd(), 'async-output'),
        )
      }),
    ),
  )

  it.live('preserves inheritance and c12 environment-specific overrides', () =>
    inConfigDirectory(() =>
      Effect.gen(function* () {
        yield* writeConfig(
          'base.config.ts',
          `export default { input: { openapi: '3.1.0' }, output: 'base-output', debug: true, client: 'fetch' }`,
        )
        yield* writeConfig(
          'openapi-ts.config.ts',
          `export default { extends: ['./base.config.ts'], $test: { client: 'xhr' }, $env: { test: { output: 'environment-output' } } }`,
        )
        const [config] = yield* resolve({} as UserConfig)
        expect(config?.client.name).toBe('xhr')
        expect(config?.debug).toBe(true)
        expect(config?.output.path.endsWith('environment-output')).toBe(true)
      }),
    ),
  )

  it.live(
    'keeps arrays ordered and callback identities without JSON serialization',
    () =>
      inConfigDirectory(() =>
        Effect.gen(function* () {
          /**
           * Method name builder for regression verification.
           * @returns The `string` result.
           */
          const methodNameBuilder = () => 'customMethod'
          const configs = yield* resolve(
            [
              { ...base, client: 'axios', services: { methodNameBuilder } },
              { ...base, client: 'fetch', output: 'second-output' },
            ] as unknown as UserConfig,
            false,
          )
          expect(configs.map((config) => config.client.name)).toEqual([
            'axios',
            'fetch',
          ])
          expect(configs[0]?.services.methodNameBuilder).toBe(methodNameBuilder)
          expect(configs[1]?.output.path.endsWith('second-output')).toBe(true)
        }),
      ),
  )

  it.live(
    'keeps discovery fresh and disables executable loading for canonical inputs',
    () =>
      inConfigDirectory(() =>
        Effect.gen(function* () {
          yield* writeConfig(
            'openapi-ts.config.ts',
            `export default { debug: true }`,
          )
          expect((yield* resolve(base))[0]?.debug).toBe(true)
          yield* writeConfig(
            'openapi-ts.config.ts',
            `throw new Error('file must not execute')`,
          )
          expect((yield* resolve(base, false))[0]?.debug).toBe(false)
          const failure = yield* Effect.result(resolve(base))
          expect(Result.isFailure(failure) && failure.failure.reason).toBe(
            'config-load-failed',
          )
        }),
      ),
  )

  it.live(
    'keeps stable typed tags for malformed configuration and missing input/output',
    () =>
      inConfigDirectory(() =>
        Effect.gen(function* () {
          for (const input of [
            { output: 'out' },
            { input: {} },
            { ...base, client: 'unsupported' },
          ]) {
            const failure = yield* Effect.result(
              resolve(input as UserConfig, false),
            )
            expect(Result.isFailure(failure) && failure.failure._tag).toBe(
              'ConfigError',
            )
            expect(Result.isFailure(failure) && failure.failure.reason).toBe(
              'config-validation-failed',
            )
          }
          yield* writeConfig('openapi-ts.config.ts', `export default { broken:`)
          const failure = yield* Effect.result(resolve(base))
          expect(Result.isFailure(failure) && failure.failure.reason).toBe(
            'config-load-failed',
          )
        }),
      ),
  )

  it.effect(
    'substitutes the exact live service contract at the composition boundary',
    () =>
      Effect.gen(function* () {
        const expected = [] as Config[]
        const test = Layer.succeed(
          ConfigurationService,
          ConfigurationService.of({
            /**
             * Resolve for regression verification.
             * @returns A lazy Effect yielding the declared result, with failures and required services retained in its type.
             */
            resolve: () => Effect.succeed(expected),
          }),
        )
        expect(yield* initConfigsEffect(base).pipe(Effect.provide(test))).toBe(
          expected,
        )
      }),
  )
})
