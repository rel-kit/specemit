/**
 * Every HTTP client variant the generator can emit (`fetch`, `node`, `axios`,
 * `xhr`, `angular`) must carry the runtime fixes for issues #41 to #45. The
 * behavior specs run the `fetch` variant; this spec checks the emitted text
 * of all five: the shared parameter serializer, a per-call `Content-Type`
 * winning, the operation's `Accept`, the typed parse error, and the `redirect`
 * option with its default. A variant that cannot hand a redirect back (`xhr`
 * and `angular` always follow) says so in its README and has no redirect
 * result in its transport.
 */
import { describe, expect, it } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import { createClientEffect } from '../../src/index'
import { rendering } from './generated-names-harness'

/** HTTP client variants the generator can emit. */
const clientVariants = ['fetch', 'node', 'axios', 'xhr', 'angular'] as const

/** How each variant applies the redirect mode, or `undefined` when it cannot. */
const redirectSupport: Record<
  (typeof clientVariants)[number],
  string | undefined
> = {
  fetch: 'redirect: options.redirect ?? config.REDIRECT,',
  node: 'redirect: options.redirect ?? config.REDIRECT,',
  axios: 'requestConfig.maxRedirects = 0;',
  xhr: undefined,
  angular: undefined,
}

/** One operation that declares a redirect and a form body with an encoding. */
const variantContract = {
  openapi: '3.0.3',
  info: { title: 'Variants', version: '1' },
  paths: {
    '/exports': {
      post: {
        operationId: 'createExport',
        requestBody: {
          content: {
            'application/x-www-form-urlencoded': {
              schema: {
                type: 'object',
                properties: { filter: { type: 'object' } },
              },
              encoding: { filter: { style: 'deepObject', explode: true } },
            },
          },
        },
        responses: {
          '200': {
            description: 'OK',
            content: { 'text/csv': { schema: { type: 'string' } } },
          },
          '303': { description: 'See the finished export' },
        },
      },
    },
  },
}

/**
 * Assert the fixes every variant's `core/request.ts` shares.
 * @param request - Emitted text of `core/request.ts`.
 * @returns Nothing; a missing fix fails the running test.
 */
const expectTransportFixes = (request: string): void => {
  expect(request).toContain('export const serializeParameter = (')
  expect(request).toContain(
    'serializeParameter(key, value, getEncoding(options._bodyEncoding, key))',
  )
  expect(request).toContain('getQueryString(query, options._queryEncoding)')
  expect(request).toContain('{ Accept: options._accept ?? DEFAULT_ACCEPT },')
  // Only a per-call Content-Type replaces the one the body decides.
  expect(request).toContain(
    "if (options.body !== undefined && !hasHeader(createHeaders(options.headers), 'Content-Type')) {",
  )
  expect(request).toContain('ResponseParseError')
  expect(request).not.toContain("redirect: 'manual',")
}

describe('generated runtime across client variants', () => {
  it.effect('emits the transport fixes for every HTTP client variant', () =>
    Effect.forEach(clientVariants, (client) =>
      Effect.gen(function* () {
        const [generated] = yield* createClientEffect({
          client,
          input: variantContract,
          output: 'runtime-variants',
          dryRun: true,
        })
        const content = (path: string) =>
          String(
            generated?.generatedArtifacts?.find((file) => file.path === path)
              ?.content ?? '',
          )
        const request = content('core/request.ts')
        expectTransportFixes(request)
        expect(content('core/OpenAPI.ts')).toContain("REDIRECT: 'follow',")
        expect(content('core/ApiError.ts')).toContain(
          'export class ResponseParseError extends ApiError',
        )
        expect(content('client.ts')).toContain('redirect?: RedirectMode;')
        const resource = content('resources/exports/exports.ts')
        expect(resource).toContain(
          '"filter": { style: \'deepObject\', explode: true },',
        )
        expect(resource).toContain("_accept: 'text/csv',")
        expect(resource).toContain('_redirectStatuses: [303],')
        expect(resource).toContain('redirect: options.redirect,')
        const support = redirectSupport[client]
        const readme = content('README.md')
        expect(readme).toContain('## File Uploads')
        if (support === undefined) {
          expect(request).not.toContain('getRedirectResult')
          expect(readme).toContain(
            "`redirect: 'manual'` cannot hand a redirect back",
          )
        } else {
          expect(request).toContain(support)
          expect(request).toContain('getRedirectResult(config, requestOptions,')
          expect(readme).toContain('resolves with a `RedirectResult`')
        }
      }),
    ).pipe(Effect.provide(rendering)),
  )
})
