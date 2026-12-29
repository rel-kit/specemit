/**
 * Regression for examples of `oneOf`/`anyOf` bodies and of deeply nested
 * arrays (issue 60). The conformance walk used to leave a union untouched,
 * so an example that named one member but lacked its required properties was
 * rejected by the SDK's own validator (8 of 148 OpenAI examples), and the
 * sampler's depth limit left `to: [{}]` in SendGrid's `sendMail`.
 *
 * The SDK is generated from `examples-follow-union-branch.json`: a
 * discriminated `oneOf` whose documented example names the second member, an
 * `anyOf` whose example fits neither member completely, a `oneOf` of two
 * `required` lists over shared properties, and a required array of referenced
 * objects below the sampler's depth. Every `@example` is parsed with the
 * validator emitted for the same method.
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
    'examples-follow-union-branch.json',
    'resources/messages/messages',
    'messagesSchemas',
    use,
  )

/**
 * Find the evaluated input of one method's example.
 * @param generated - Examples read from the generated resource.
 * @param method - Generated method name.
 * @returns The example input, or `undefined` when the method has no example.
 */
const inputOf = (generated: GeneratedExamples, method: string) =>
  generated.examples.find((example) => example.method === method)?.input

it.live(
  'parses every union and nested-array example with the method validator',
  () =>
    withMessages(({ examples, schemas }) => {
      expect(examples.map(({ method }) => method).sort()).toEqual([
        'createNotification',
        'createSearch',
        'createStore',
        'sendMail',
      ])
      for (const { method, input } of examples) {
        // Invariant: the harness reads examples and schemas from the same resource, so every example method has a schema.
        const result = schemas[method]!.input.safeParse(input)
        expect(result.error?.issues ?? []).toEqual([])
      }
    }),
  60_000,
)

it.live(
  'completes the member a discriminator names for the documented example',
  () =>
    withMessages((generated) => {
      expect(inputOf(generated, 'createNotification')).toEqual({
        body: { channel: 'sms', phone: 'stringst' },
      })
    }),
  60_000,
)

it.live(
  'fills the first member of the value’s type when no member fits',
  () =>
    withMessages((generated) => {
      expect(inputOf(generated, 'createSearch')).toEqual({
        body: { filter: { field: 'age', value: 'string' } },
      })
    }),
  60_000,
)

it.live(
  'keeps only the properties of one member of an exclusive union',
  () =>
    withMessages((generated) => {
      expect(inputOf(generated, 'createStore')).toEqual({
        body: { source: { ids: ['string'] } },
      })
    }),
  60_000,
)

it.live(
  'fills required members of array items below the sampler depth',
  () =>
    withMessages((generated) => {
      expect(inputOf(generated, 'sendMail')).toEqual({
        body: {
          personalizations: [{ to: [{ email: 'user@example.com' }] }],
        },
      })
    }),
  60_000,
)
