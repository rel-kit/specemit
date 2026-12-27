import { describe, expect, it } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import * as Layer from 'effect/Layer'
import { ConfigurationService } from '@specemit/sdk-generator-config'
import { createClientEffect, GeneratorLive } from '../../src/index'

/** Rendering owns its compiler, templates and per-invocation configuration. */
const rendering = Layer.merge(GeneratorLive, ConfigurationService.layer)

describe('binary request input contract', () => {
  for (const mediaType of [
    'application/octet-stream',
    'application/octet-stream; charset=binary',
  ]) {
    it.effect(`aligns binary validation and encoding for ${mediaType}`, () =>
      Effect.gen(function* () {
        const [client] = yield* createClientEffect({
          input: {
            openapi: '3.0.3',
            info: { title: 'Binary request', version: '1' },
            paths: {
              '/uploads': {
                post: {
                  operationId: 'upload',
                  requestBody: {
                    required: true,
                    content: {
                      [mediaType]: {
                        schema: { type: 'string', format: 'binary' },
                      },
                    },
                  },
                  responses: { '204': { description: 'Uploaded' } },
                },
              },
            },
          },
          output: 'binary-request-contract',
          dryRun: true,
        })
        const artifacts = client?.generatedArtifacts ?? []
        const schemas = artifacts.find(
          (artifact) =>
            artifact.path === 'resources/uploads/uploads.schemas.ts',
        )
        const resource = artifacts.find(
          (artifact) => artifact.path === 'resources/uploads/uploads.ts',
        )
        expect(schemas?.content).toContain(
          '"body": z.strictObject({ base64: z.string(), filename: z.string().optional(), contentType: z.string().optional() })',
        )
        expect(schemas?.content).not.toContain('"body": z.string()')
        expect(resource?.content).toContain(
          'this.decodeBinaryBytes(data.body.base64)',
        )
        expect(resource?.content).toContain("requestType: 'binary'")
      }).pipe(Effect.provide(rendering)),
    )
  }
})
