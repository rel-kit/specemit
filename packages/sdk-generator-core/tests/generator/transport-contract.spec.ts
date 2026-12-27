import { describe, expect, it } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import * as Layer from 'effect/Layer'
import { ConfigurationService } from '@specemit/sdk-generator-config'
import { createClientEffect, GeneratorLive } from '../../src/index'
import type { GeneratedSdkArtifact } from '@specemit/sdk-generator-shared/types/client'

/** A minimal operation keeps transport contracts independent of model complexity. */
const input = {
  openapi: '3.0.3',
  info: { title: 'Transport contract', version: '1' },
  paths: {
    '/health': {
      get: {
        operationId: 'health',
        responses: {
          '200': {
            description: 'OK',
            content: { 'application/json': { schema: { type: 'string' } } },
          },
        },
      },
    },
  },
}

/** Live rendering uses invocation-owned configuration, templates and compiler services. */
const rendering = Layer.merge(GeneratorLive, ConfigurationService.layer)

/**
 * Render the selected transport without writing SDK output.
 * @param client - Transport whose public configuration and request contract is inspected.
 * @returns Lazy generated artifacts or public generation errors; dependencies finalize before completion.
 */
const render = (client: 'angular' | 'node' | 'fetch') =>
  createClientEffect({
    client,
    includeTests: client === 'angular',
    input,
    output: 'transport-contract',
    dryRun: true,
  }).pipe(
    Effect.map((clients) => clients[0]?.generatedArtifacts ?? []),
    Effect.provide(rendering),
  )

/**
 * Require an emitted artifact before inspecting its public transport contract.
 * @param artifacts - Rendered SDK files in their established output order.
 * @param path - Relative source path required by the contract.
 * @returns Exact generated source; a missing file fails the test.
 */
const source = (
  artifacts: readonly GeneratedSdkArtifact[],
  path: string,
): string => {
  const artifact = artifacts.find((artifact) => artifact.path === path)
  expect(artifact, `Missing generated ${path}`).toBeDefined()
  return artifact!.content
}

describe('generated transport contracts', () => {
  it.effect(
    'supplies Angular HttpClient in configuration examples and generated tests',
    () =>
      Effect.gen(function* () {
        const artifacts = yield* render('angular')
        expect(source(artifacts, 'docs/sdk-configuration.md')).toContain(
          'httpClient',
        )
        expect(source(artifacts, 'tests/default.test.ts')).toContain(
          'httpClient',
        )
      }),
  )

  it.effect(
    'requires Angular HttpClient while preserving cancellable Promise facade methods',
    () =>
      Effect.gen(function* () {
        const artifacts = yield* render('angular')
        const client = source(artifacts, 'client.ts')
        expect(client).toContain('httpClient: HttpClient')
        expect(client).toContain('request<T>(this.config, this.http, options)')
        expect(client).toContain('onCancel(() => subscription.unsubscribe())')
        expect(source(artifacts, 'resources/resource.ts')).toContain(
          'CancelablePromise<T>',
        )
        expect(source(artifacts, 'resources/resource.ts')).toContain(
          'setConfig(config: Partial<Config>)',
        )
        expect(source(artifacts, 'index.ts')).toContain(
          'constructor(config: Config)',
        )
      }),
  )

  it.effect('uses node-fetch and matches its configurable fetch type', () =>
    Effect.gen(function* () {
      const artifacts = yield* render('node')
      expect(source(artifacts, 'core/request.ts')).toContain(
        '(config.FETCH ?? fetch)(url, request)',
      )
      expect(source(artifacts, 'core/OpenAPI.ts')).toContain(
        'FETCH?: typeof fetch',
      )
      expect(source(artifacts, 'client.ts')).toContain(
        "fetch?: OpenAPIConfig['FETCH']",
      )
    }),
  )

  it.effect(
    'retains browser fetch selection and optional facade configuration',
    () =>
      Effect.gen(function* () {
        const artifacts = yield* render('fetch')
        expect(source(artifacts, 'core/request.ts')).toContain(
          '(config.FETCH ?? globalThis.fetch)(url, request)',
        )
        expect(source(artifacts, 'core/OpenAPI.ts')).toContain(
          'FETCH?: typeof globalThis.fetch',
        )
        expect(source(artifacts, 'index.ts')).toContain(
          'constructor(config: Config = {})',
        )
      }),
  )
})
