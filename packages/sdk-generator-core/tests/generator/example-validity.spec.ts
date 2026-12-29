/**
 * Regression for generated examples that did not run (issue 49). The SDK is
 * generated from `examples-pass-input-validation.json`, whose operations
 * carry the shapes that broke examples in real contracts: a form body (shown
 * under `formData:` while the method takes `body`), a documented example that
 * is a description sentence for a `format: uuid` parameter, values outside
 * `minimum`/`maximum` and `enum`, a `pattern` with a length, patterns with
 * `\d` on a parameter and on a body field (the inline validators used to
 * escape the backslash twice and reject every digit), and a pattern no sample
 * can be built for.
 *
 * Every `@example` is evaluated and parsed with the input validator emitted
 * for the same method, so the spec fails whenever an example shows a call the
 * SDK itself would reject.
 */
import { expect, it } from '@effect/vitest'
import {
  withGeneratedExamples,
  type GeneratedExamples,
} from './generated-examples-harness'

/**
 * Run a spec body against the examples generated for the messages resource.
 * @param use - Receives the validators, examples and README; see the harness.
 * @returns A lazy Effect with the generator, platform and scope provided.
 */
const withMessages = (use: (generated: GeneratedExamples) => void) =>
  withGeneratedExamples(
    'examples-pass-input-validation.json',
    'resources/messages/messages',
    'messagesSchemas',
    use,
  )

it.live(
  'parses every example it can sample with the method input validator',
  () =>
    withMessages(({ examples, schemas }) => {
      const sampled = examples.filter(({ method }) => method !== 'getVoucher')
      expect(sampled.map(({ method }) => method)).toEqual([
        'sendMessage',
        'uploadDocument',
      ])
      for (const { method, input } of sampled) {
        // Invariant: the harness reads examples and schemas from the same resource, so every example method has a schema.
        const result = schemas[method]!.input.safeParse(input)
        expect(result.error?.issues ?? []).toEqual([])
      }
    }),
  60_000,
)

it.live(
  'shows a form or multipart body under the `body` key',
  () =>
    withMessages(({ examples }) => {
      for (const { code } of examples) expect(code).not.toContain('formData')
      // Invariant: the fixture declares three operations, so `examples` has indexes 0 to 2 (asserted in the first test).
      expect(examples[0]!.code).toContain('  body: {')
      expect(examples[1]!.input).toEqual({
        body: { file: 'string', label: 'string' },
      })
    }),
  60_000,
)

it.live(
  'replaces documented values the validator rejects',
  () =>
    withMessages(({ examples }) => {
      // Invariant: `sendMessage` is the fixture's first operation.
      expect(examples[0]!.input).toMatchObject({
        accountSid: `AC${'0'.repeat(32)}`,
        paymentId: '123e4567-e89b-42d3-a456-426614174000',
        sentAfter: '2024-01-15T09:30:00Z',
        pageSize: 50,
        beta: true,
        priority: 'low',
        zip: '00000',
        body: { to: '+10000000', code: 'stringstring' },
      })
      expect(examples[0]!.code).not.toContain('uuid format')
    }),
  60_000,
)

it.live(
  'leaves a marked comment instead of a literal for a pattern it cannot sample',
  () =>
    withMessages(({ examples }) => {
      // Invariant: the fixture declares `getVoucher`; the first test lists it apart from the sampled methods.
      const voucher = examples.find(({ method }) => method === 'getVoucher')!
      expect(voucher.code).toContain(
        '// code: <string matching ^(?=.*[A-Z])[A-Z0-9]{8}$>',
      )
      expect(voucher.input).toEqual({})
    }),
  60_000,
)

it.live(
  'derives the README title and auth sample from the contract',
  () =>
    withMessages(({ readme }) => {
      expect(readme.split('\n')[0]).toBe('# Courier API SDK')
      expect(readme).toContain(
        "globalQuery: {\n    partner_key: 'YOUR_API_KEY',",
      )
      expect(readme).toContain(
        'sdk.client.setConfig({ globalQuery: { partner_key: apiKey } });',
      )
      expect(readme).not.toContain('Bearer')
    }),
  60_000,
)
