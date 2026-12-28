/**
 * Every HTTP client variant the generator can emit (`fetch`, `node`, `axios`,
 * `xhr`, `angular`) must carry the same response validation surface: the
 * `validateResponses` option with default `throw`, the exported
 * `ResponseValidationError`, the `validateResponse` method on the resource
 * base and the method ending that calls it. The README and configuration doc
 * must use the accessor of a real generated method, not a fixed sample path.
 */
import { describe, expect, it } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import { createClientEffect } from '../../src/index'
import { rendering } from './generated-names-harness'

/** HTTP client variants the generator can emit. */
const clientVariants = ['fetch', 'node', 'axios', 'xhr', 'angular'] as const

/** One operation; enough to render every client variant. */
const variantContract = {
  openapi: '3.0.3',
  info: { title: 'Variants', version: '1' },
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

describe('generated response validation across client variants', () => {
  it.effect('emits the option for every HTTP client variant', () =>
    Effect.forEach(clientVariants, (client) =>
      Effect.gen(function* () {
        const [generated] = yield* createClientEffect({
          client,
          input: variantContract,
          output: 'response-validation-variants',
          dryRun: true,
        })
        const content = (path: string) =>
          String(
            generated?.generatedArtifacts?.find((file) => file.path === path)
              ?.content ?? '',
          )
        expect(content('client.ts')).toContain(
          "export type ResponseValidationMode = 'throw' | 'warn' | 'off';",
        )
        expect(content('client.ts')).toContain(
          "public validateResponses: ResponseValidationMode = 'throw';",
        )
        expect(content('client.ts')).toContain(
          'export class ResponseValidationError extends Error',
        )
        expect(content('resources/resource.ts')).toContain(
          'protected validateResponse<T>(',
        )
        expect(content('resources/health/health.ts')).toContain(
          "return this.validateResponse('health', healthSchemas.health.output, response ?? null, options.validateResponses);",
        )
        expect(content('index.ts')).toContain('ResponseValidationError }')
        expect(content('README.md')).toContain('## Response Validation')
        expect(content('README.md')).toContain('sdk.health.health(')
        expect(content('README.md')).not.toContain('sdk.api.pet')
        expect(content('docs/sdk-configuration.md')).not.toContain(
          'sdk.api.pet',
        )
      }),
    ).pipe(Effect.provide(rendering)),
  )
})
