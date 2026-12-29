/**
 * Regression for a nullable multipart field sent as `null` (issue 61): it
 * must be left out of the `FormData`, not sent as the text `null`.
 *
 * The behavior is checked on the `fetch` variant against a recording
 * transport with `multipart-accepts-files.json`, whose `cover` file field is
 * nullable. Every HTTP client variant builds its form through the same
 * `appendFormDataValue`, so the emitted transport of all five is checked for
 * the guard that skips `null` and `undefined` before anything is appended.
 */
import { expect, it } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import { createClientEffect } from '../../src/index'
import { rendering } from './generated-names-harness'
import {
  recordingSdk,
  withRuntimeSdk,
  type UploadsSdk,
} from './runtime-harness'

/** HTTP client variants the generator can emit. */
const clientVariants = ['fetch', 'node', 'axios', 'xhr', 'angular'] as const

/** Start of the form field writer every variant emits. */
const nullGuard =
  /const appendFormDataValue = \(formData: FormData, key: string, value: unknown\): void => \{\s*if \(value === undefined \|\| value === null\) \{\s*return;/

/** A contract with one multipart body that has a nullable file field. */
const contract = {
  openapi: '3.1.0',
  info: { title: 'Nullable multipart field', version: '1' },
  paths: {
    '/scans': {
      post: {
        operationId: 'uploadScan',
        requestBody: {
          content: {
            'multipart/form-data': {
              schema: {
                type: 'object',
                properties: {
                  cover: { type: ['string', 'null'], format: 'binary' },
                },
              },
            },
          },
        },
        responses: { '204': { description: 'Uploaded' } },
      },
    },
  },
}

it.live(
  'leaves a null or undefined field out of the FormData',
  () =>
    withRuntimeSdk<UploadsSdk>('multipart-accepts-files.json', ({ module }) =>
      Effect.gen(function* () {
        const { sdk, requests } = recordingSdk(
          module,
          () => new Response(null, { status: 204 }),
        )
        yield* Effect.promise(() =>
          sdk.uploads.uploadScan({
            body: { cover: null, raw: undefined, encoded: 'aGk=' },
          }),
        )
        const body = requests[0]?.body
        expect(body).toBeInstanceOf(FormData)
        expect(body instanceof FormData && [...body.entries()]).toEqual([
          ['encoded', 'aGk='],
        ])
      }),
    ),
  60_000,
)

it.effect('skips null and undefined form fields in every client variant', () =>
  Effect.forEach(clientVariants, (client) =>
    Effect.gen(function* () {
      const [generated] = yield* createClientEffect({
        client,
        input: contract,
        output: 'multipart-null-fields',
        dryRun: true,
      })
      const request = generated?.generatedArtifacts?.find(
        (file) => file.path === 'core/request.ts',
      )
      expect(String(request?.content)).toMatch(nullGuard)
    }),
  ).pipe(Effect.provide(rendering)),
)
