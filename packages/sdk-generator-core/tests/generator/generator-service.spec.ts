import { fileURLToPath } from 'node:url'
import { existsSync, readFileSync, rmSync } from 'node:fs'
import path from 'node:path'
import { afterEach, describe, expect, it } from '@effect/vitest'
import * as Duration from 'effect/Duration'
import * as Effect from 'effect/Effect'
import * as Deferred from 'effect/Deferred'
import * as Fiber from 'effect/Fiber'
import * as Ref from 'effect/Ref'
import * as Layer from 'effect/Layer'
import {
  BunChildProcessSpawner,
  BunFileSystem,
  BunPath,
} from '@effect/platform-bun'

import { initConfigs } from '@specemit/sdk-generator-core'
import {
  ConfigurationService,
  initConfigsEffect,
} from '@specemit/sdk-generator-config'
import { ArtifactService } from '@specemit/sdk-generator-core/generator/effect-core/ArtifactService'
import { ArtifactWriterService } from '@specemit/sdk-generator-core/generator/effect-core/ArtifactWriterService'
import { ClientParserService } from '@specemit/sdk-generator-core/generator/effect-core/ClientParserService'
import { GenerationIssueService } from '@specemit/sdk-generator-core/generator/effect-core/GenerationIssueService'
import {
  GeneratorPolicies,
  type GeneratorPoliciesShape,
} from '@specemit/sdk-generator-core/generator/effect-core/GeneratorPolicies'
import {
  createClientProgram,
  GeneratorLive,
} from '@specemit/sdk-generator-core/generator/effect-core/GeneratorRuntime'
import { GeneratorService } from '@specemit/sdk-generator-core/generator/effect-core/GeneratorService'
import { OpenApiInputService } from '@specemit/sdk-generator-core/generator/effect-core/OpenApiInputService'
import { OutputProcessorService } from '@specemit/sdk-generator-core/generator/effect-core/OutputProcessorService'
import { TemplatePackService } from '@specemit/sdk-generator-core/generator/effect-core/TemplatePackService'
import type { Client } from '@specemit/sdk-generator-shared/types/client'
import type { Config } from '@specemit/sdk-generator-shared/types/config'

/**
 * Package root used by regression verification.
 */
const packageRoot = fileURLToPath(
  new URL('../../../sdk-generator/', import.meta.url),
)

/**
 * Generated root used by regression verification.
 */
const generatedRoot = path.resolve(packageRoot, 'generated', 'effect-core')

/**
 * Fixture path for regression verification.
 * @param name - Name used by this operation; casing and escaping follow the owning domain rules.
 * @returns The `string` result.
 */
const fixturePath = (name: string) =>
  path.resolve(packageRoot, 'fixtures', name)

/**
 * Generated path for regression verification.
 * @param name - Name used by this operation; casing and escaping follow the owning domain rules.
 * @returns The `string` result.
 */
const generatedPath = (name: string) => path.resolve(generatedRoot, name)

/**
 * Concurrent policies used by regression verification.
 */
const concurrentPolicies: GeneratorPoliciesShape = {
  inputTimeout: Duration.seconds(30),
  outputProcessorTimeout: Duration.minutes(1),
  runConcurrency: 2,
}

/**
 * Compose the concurrent policy layer dependencies within the owning invocation scope.
 */
const ConcurrentPolicyLayer = Layer.succeed(
  GeneratorPolicies,
  concurrentPolicies,
)

/**
 * Concurrent generator dependencies used by regression verification.
 */
const ConcurrentGeneratorDependencies = Layer.mergeAll(
  ArtifactService.layer,
  ArtifactWriterService.layer,
  ClientParserService.layer,
  GenerationIssueService.layer,
  OpenApiInputService.layer,
  OutputProcessorService.layer,
  TemplatePackService.layer,
).pipe(
  Layer.provide(
    Layer.mergeAll(
      ConcurrentPolicyLayer,
      BunFileSystem.layer,
      BunPath.layer,
      BunChildProcessSpawner.layer.pipe(
        Layer.provide(Layer.mergeAll(BunFileSystem.layer, BunPath.layer)),
      ),
    ),
  ),
)

/**
 * Compose the concurrent generator live dependencies within the owning invocation scope.
 */
const ConcurrentGeneratorLive = GeneratorService.layer.pipe(
  Layer.provide(
    Layer.mergeAll(ConcurrentPolicyLayer, ConcurrentGeneratorDependencies),
  ),
)

/**
 * Run create client concurrently for regression verification.
 * @param configs - Configurations in caller order; returned client order matches this sequence.
 * @returns A Promise resolving to `readonly Client[]`; rejections retain the boundary's error translation.
 */
const runCreateClientConcurrently = (
  configs: readonly Config[],
): Promise<readonly Client[]> =>
  Effect.runPromise(
    Effect.gen(function* () {
      const generator = yield* GeneratorService
      return yield* generator.generateMany(configs)
    }).pipe(Effect.provide(ConcurrentGeneratorLive)),
  ) as Promise<readonly Client[]>

/**
 * Run create client for regression verification.
 * @param configs - Configurations in caller order; returned client order matches this sequence.
 * @returns A Promise resolving to `readonly Client[]`; rejections retain the boundary's error translation.
 */
const runCreateClient = (
  configs: readonly Config[],
): Promise<readonly Client[]> =>
  Effect.runPromise(
    createClientProgram(configs).pipe(Effect.provide(GeneratorLive)),
  ) as Promise<readonly Client[]>

afterEach(() => {
  rmSync(generatedRoot, {
    force: true,
    recursive: true,
  })
})

describe('GeneratorService', () => {
  it.effect(
    'shares the Layer concurrency bound across simultaneous callers and retains caller order',
    () =>
      Effect.gen(function* () {
        const state = yield* Ref.make({ active: 0, maximum: 0, entered: 0 })
        const ready = yield* Deferred.make<void>()
        const release = yield* Deferred.make<void>()
        const inputLayer = Layer.succeed(
          OpenApiInputService,
          OpenApiInputService.of({
            /**
             * Hold trusted input resolution until two callers occupy the shared semaphore.
             * @param input - Test identity placed in the generated server URL.
             * @returns Lazy minimal OpenAPI input; active counts are released on interruption too.
             */

            resolve: (input) =>
              Effect.gen(function* () {
                const current = yield* Ref.updateAndGet(state, (previous) => ({
                  active: previous.active + 1,
                  maximum: Math.max(previous.maximum, previous.active + 1),
                  entered: previous.entered + 1,
                }))
                if (current.entered === 2)
                  yield* Deferred.succeed(ready, undefined)
                yield* Deferred.await(release)
                return {
                  openapi: '3.0.3',
                  info: { title: 'Concurrency contract', version: '1' },
                  servers: [{ url: `https://${String(input)}.example` }],
                  paths: {
                    '/health': {
                      get: {
                        operationId: 'health',
                        responses: {
                          '200': { description: 'Healthy' },
                          default: { description: 'Fallback' },
                        },
                      },
                    },
                  },
                }
              }).pipe(
                Effect.ensuring(
                  Ref.update(state, (previous) => ({
                    ...previous,
                    active: previous.active - 1,
                  })),
                ),
              ),
          }),
        )
        const domainLayer = GeneratorService.layer.pipe(
          Layer.provide(
            Layer.mergeAll(
              ArtifactService.layer,
              ArtifactWriterService.layer,
              ClientParserService.layer,
              GenerationIssueService.layer,
              OutputProcessorService.layer,
              TemplatePackService.layer,
              inputLayer,
            ),
          ),
          Layer.provide(
            Layer.mergeAll(
              ConcurrentPolicyLayer,
              BunFileSystem.layer,
              BunPath.layer,
              BunChildProcessSpawner.layer.pipe(
                Layer.provide(
                  Layer.mergeAll(BunFileSystem.layer, BunPath.layer),
                ),
              ),
            ),
          ),
        )
        yield* Effect.gen(function* () {
          const configurations = (yield* Effect.forEach(
            ['a', 'b', 'c', 'd', 'e', 'f'],
            (input) =>
              initConfigsEffect(
                { input, output: generatedPath(input), dryRun: true },
                false,
              ),
          )).flat()
          const generator = yield* GeneratorService
          const callers = yield* Effect.forEach([0, 2, 4], (index) =>
            Effect.forkScoped(
              generator.generateMany(configurations.slice(index, index + 2)),
            ),
          )
          yield* Deferred.await(ready)
          expect((yield* Ref.get(state)).active).toBe(2)
          expect((yield* Ref.get(state)).entered).toBe(2)
          yield* Deferred.succeed(release, undefined)
          const clients = (yield* Effect.forEach(callers, Fiber.join)).flat()
          expect(clients.map((client) => client.server)).toEqual(
            ['a', 'b', 'c', 'd', 'e', 'f'].map(
              (input) => `https://${input}.example`,
            ),
          )
          expect(yield* Ref.get(state)).toEqual({
            active: 0,
            maximum: 2,
            entered: 6,
          })
        }).pipe(
          Effect.provide(Layer.merge(domainLayer, ConfigurationService.layer)),
          Effect.scoped,
        )
      }),
    20_000,
  )

  it('parses a TypeScript fetch SDK config through the Effect runtime', async () => {
    const configs = await initConfigs({
      client: 'fetch',
      dryRun: true,
      input: fixturePath('petstore-v3.json'),
      output: generatedPath('petstore-fetch'),
    })
    const [client] = await runCreateClient(configs)

    expect(client?.services.length).toBeGreaterThan(0)
    expect(client?.models.length).toBeGreaterThan(0)
    expect(client?.generationOptions?.outputLanguage?.value).toBe('typescript')
    expect(client?.generatedArtifacts?.length).toBeGreaterThan(0)
    expect(existsSync(configs[0]?.output.path ?? '')).toBe(false)
  })

  it('isolates config, naming, templates, and output paths at concurrency 2', async () => {
    const [fetchConfig] = await initConfigs({
      client: 'fetch',
      input: fixturePath('petstore-v3.json'),
      name: 'FetchPetstore',
      output: generatedPath('concurrent-fetch'),
      services: {
        asClass: true,
        export: true,
        name: '{{name}}FetchApi',
        operationId: true,
      },
      types: {
        name: 'PascalCase',
      },
    })
    const [axiosConfig] = await initConfigs({
      client: 'axios',
      input: fixturePath('petstore-v3.json'),
      name: 'AxiosPetstore',
      output: generatedPath('concurrent-axios'),
      services: {
        asClass: true,
        export: true,
        name: '{{name}}AxiosApi',
        operationId: false,
      },
      types: {
        name: 'preserve',
      },
    })

    if (!fetchConfig || !axiosConfig) {
      throw new Error('Expected both concurrent test configs to initialize.')
    }

    const [fetchClient, axiosClient] = await runCreateClientConcurrently([
      fetchConfig,
      axiosConfig,
    ])

    expect(fetchClient?.generatedArtifacts?.length).toBeGreaterThan(0)
    expect(axiosClient?.generatedArtifacts?.length).toBeGreaterThan(0)
    const fetchOperationNames = new Set(
      fetchClient?.services.flatMap((service) =>
        service.operations.map((operation) => operation.name),
      ),
    )
    const axiosOperationNames = new Set(
      axiosClient?.services.flatMap((service) =>
        service.operations.map((operation) => operation.name),
      ),
    )

    expect(fetchOperationNames.has('getPetById')).toBe(true)
    expect(fetchOperationNames.has('getPetByPetId')).toBe(false)
    expect(axiosOperationNames.has('getPetByPetId')).toBe(true)
    expect(axiosOperationNames.has('getPetById')).toBe(false)

    const fetchIndex = readFileSync(
      path.join(fetchConfig.output.path, 'index.ts'),
      'utf8',
    )
    const axiosIndex = readFileSync(
      path.join(axiosConfig.output.path, 'index.ts'),
      'utf8',
    )
    const fetchClientSource = readFileSync(
      path.join(fetchConfig.output.path, 'client.ts'),
      'utf8',
    )
    const axiosClientSource = readFileSync(
      path.join(axiosConfig.output.path, 'client.ts'),
      'utf8',
    )

    expect(fetchIndex).toContain('class FetchPetstore')
    expect(fetchIndex).not.toContain('AxiosPetstore')
    expect(axiosIndex).toContain('class AxiosPetstore')
    expect(axiosIndex).not.toContain('FetchPetstore')
    expect(fetchClientSource).not.toContain('AxiosOptions')
    expect(axiosClientSource).toContain('AxiosOptions')
    expect(existsSync(path.join(fetchConfig.output.path, 'client.ts'))).toBe(
      true,
    )
    expect(existsSync(path.join(axiosConfig.output.path, 'client.ts'))).toBe(
      true,
    )
    expect(
      existsSync(path.join(fetchConfig.output.path, 'concurrent-axios')),
    ).toBe(false)
    expect(
      existsSync(path.join(axiosConfig.output.path, 'concurrent-fetch')),
    ).toBe(false)
  }, 20_000)
})
