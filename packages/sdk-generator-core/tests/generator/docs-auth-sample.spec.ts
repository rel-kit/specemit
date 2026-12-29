/**
 * Regression for the credentials shown in generated docs (issue 60). The docs
 * pages printed a fixed bearer token and a fixed `X-API-Key` header whatever
 * the contract declared, sampled document-level security only, and every
 * sample configuration carried the browser credentials options.
 *
 * Four fixtures cover the cases: security declared on one operation only
 * (the sample must name that operation's API key header), no security at all
 * (no credential may be shown), an API key in a cookie (the only case in
 * which `WITH_CREDENTIALS` and `CREDENTIALS` belong in the sample) and two
 * operations with different security (every output must sample the one the
 * document lists first). Each is read from the generated Markdown pages, the
 * README and the docs preview.
 */
import { expect, it } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import { previewFixture } from './docs-preview-harness'
import {
  contentOf,
  generateFixture,
  rendering,
} from './generated-names-harness'

/** Generated docs page that holds the SDK configuration samples. */
const configurationPage = 'docs/sdk-configuration.md'

/** The credentials line of a sample client configuration, as printed in code. */
const credentialsLine = "CREDENTIALS: 'include',"

/**
 * Generate one fixture and read what its outputs say about authentication.
 * @param fixture - File name under `tests/fixtures/openapi`.
 * @returns A lazy Effect yielding the configuration page, the README and the preview text, with the generator provided.
 */
const authOutputs = (fixture: string) =>
  Effect.gen(function* () {
    const { files } = yield* generateFixture(fixture)
    return {
      page: contentOf(files, configurationPage),
      readme: contentOf(files, 'README.md'),
      preview: yield* previewFixture(fixture),
    }
  }).pipe(Effect.provide(rendering))

/**
 * Count how often a text occurs.
 * @param content - Text to search.
 * @param text - Text to count.
 * @returns Number of non-overlapping occurrences.
 */
const count = (content: string, text: string): number =>
  content.split(text).length - 1

it.live(
  'samples the security of the first secured operation in every output',
  () =>
    Effect.gen(function* () {
      const outputs = yield* authOutputs('security-only-on-operation.json')
      for (const content of [outputs.page, outputs.readme]) {
        expect(content).toContain("'X-Partner-Key': 'YOUR_API_KEY'")
        expect(content).toContain(
          "sdk.client.setAuthHeaders({ 'X-Partner-Key': apiKey });",
        )
      }
      expect(outputs.preview).toContain("'X-Partner-Key': 'YOUR_API_KEY'")
      expect(outputs.preview).toContain(
        "sdk.client.setAuthHeaders({ 'X-Partner-Key': apiKey });",
      )
      for (const content of Object.values(outputs)) {
        expect(content).not.toContain('Bearer')
        expect(content).not.toContain('X-API-Key')
      }
    }),
  120_000,
)

it.live(
  'shows no credential for a contract without security',
  () =>
    Effect.gen(function* () {
      const outputs = yield* authOutputs(
        'nested-resource-named-like-base-member.json',
      )
      for (const content of Object.values(outputs)) {
        expect(content).not.toContain('YOUR_')
        expect(content).not.toContain('Bearer')
        expect(content).not.toContain('apiKey')
        expect(content).not.toMatch(/setAuthHeaders\(\{/)
      }
    }),
  120_000,
)

it.live(
  'puts the credentials options in the sample only for cookie authentication',
  () =>
    Effect.gen(function* () {
      const header = yield* authOutputs('security-only-on-operation.json')
      const cookie = yield* authOutputs('security-session-cookie.json')
      expect(header.readme).not.toContain(credentialsLine)
      expect(cookie.readme).toContain(
        "WITH_CREDENTIALS: true,\n  CREDENTIALS: 'include',",
      )
      // The page always explains the options once, under "HttpOnly session cookies".
      expect(count(header.page, credentialsLine)).toBe(1)
      expect(count(cookie.page, credentialsLine)).toBe(2)
      expect(count(cookie.preview, 'WITH_CREDENTIALS: true')).toBeGreaterThan(
        count(header.preview, 'WITH_CREDENTIALS: true'),
      )
    }),
  120_000,
)

it.live(
  'picks the same operation for the README and the docs, in document order',
  () =>
    Effect.gen(function* () {
      // The document lists a public `/apples`, then `/zebras` (bearer), then
      // `/apples/crates` (API key). The parser groups operations by tag, so
      // the README used to sample the API key while the docs sampled the
      // bearer token.
      const outputs = yield* authOutputs(
        'security-differs-by-operation-order.json',
      )
      for (const content of [outputs.page, outputs.readme]) {
        expect(content).toContain('Bearer YOUR_BEARER_TOKEN')
        expect(content).not.toContain('X-Apple-Key')
      }
      // The preview also documents each operation's own security, so only
      // its configuration sample is compared.
      expect(outputs.preview).toContain('Bearer YOUR_BEARER_TOKEN')
      expect(outputs.preview).not.toContain("'X-Apple-Key': 'YOUR_API_KEY'")
    }),
  120_000,
)
