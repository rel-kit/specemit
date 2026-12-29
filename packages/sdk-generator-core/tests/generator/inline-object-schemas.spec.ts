/**
 * Regression for how inline object schemas are validated. Schemas declared
 * inside an operation reach the validator emitter through `modelJsonSchema`,
 * which used to close every object: a plain `type: object` accepted only
 * empty-object values, `additionalProperties: true` next to `properties`
 * became a required key named `[key: string]`, and an object that did not
 * mention `additionalProperties` rejected undeclared keys.
 *
 * Each case generates the SDK for a minimal fixture, imports the emitted Zod
 * validators and parses values with them. The rule under test is JSON
 * Schema's: undeclared keys are accepted unless the contract says
 * `additionalProperties: false`, and a schema there constrains their values.
 * Only the SDK's own input wrapper (`body` plus named parameters) stays
 * closed, because an unknown key there is a caller mistake.
 */
import { expect, it } from '@effect/vitest'
import { accepts, withGeneratedSchemas } from './generated-schemas-harness'

it.live(
  'accepts any JSON values in a plain `type: object` schema',
  () =>
    withGeneratedSchemas(
      'free-form-object-property.json',
      'resources/mail/mail',
      'mailSchemas',
      ({ schemas, schemasSource }) => {
        const { input, output } = schemas.sendMail!
        const body = { template_id: 'd-1' }
        const data = { first_name: 'Ali', total: 12, nested: { a: [1] } }
        expect(accepts(input, { body: { ...body, template_data: data } })).toBe(
          true,
        )
        expect(accepts(input, { body: { ...body, template_data: {} } })).toBe(
          true,
        )
        // Still an object: a scalar or an array is the wrong type.
        expect(
          accepts(input, { body: { ...body, template_data: 'Ali' } }),
        ).toBe(false)
        expect(accepts(input, { body: { ...body, template_data: [1] } })).toBe(
          false,
        )
        // A typed dictionary keeps validating its values.
        expect(accepts(input, { body: { ...body, headers: { a: 'b' } } })).toBe(
          true,
        )
        expect(accepts(input, { body: { ...body, headers: { a: 1 } } })).toBe(
          false,
        )
        expect(accepts(output, { message: 'queued', attempts: 1 })).toBe(true)
        expect(accepts(output, 'queued')).toBe(false)
        expect(schemasSource).not.toContain('catchall(z.strictObject({}))')
      },
    ),
  60_000,
)

it.live(
  'keeps `additionalProperties: true` out of the declared properties',
  () =>
    withGeneratedSchemas(
      'additional-properties-true-with-properties.json',
      'resources/apps-approve/apps',
      'appsSchemas',
      ({ schemas, schemasSource }) => {
        const { output } = schemas.approveApp!
        expect(accepts(output, { ok: true })).toBe(true)
        expect(accepts(output, { ok: true, extra: 1 })).toBe(true)
        expect(accepts(output, { ok: 'yes' })).toBe(false)
        expect(accepts(output, { extra: 1 })).toBe(false)
        expect(schemasSource).not.toContain('[key: string]')
      },
    ),
  60_000,
)

it.live(
  'accepts undeclared keys unless the schema forbids them',
  () =>
    withGeneratedSchemas(
      'inline-object-undeclared-keys.json',
      'resources/payments/payments',
      'paymentsSchemas',
      ({ schemas }) => {
        const list = schemas.listPayments!
        const create = schemas.createPayment!
        const payment = { id: 'p1', fee: 3 }
        // Response without `additionalProperties`: open at every level.
        expect(accepts(list.output, { payments: [payment], meta: {} })).toBe(
          true,
        )
        expect(accepts(list.output, { payments: [{ id: 1 }] })).toBe(false)
        // Request body without `additionalProperties`: open as well.
        expect(accepts(create.input, { body: { amount: 5, note: 'x' } })).toBe(
          true,
        )
        expect(accepts(create.input, { body: { amount: '5' } })).toBe(false)
        // `additionalProperties: <schema>` constrains the undeclared values.
        const metadata = { order: 'o1', weight: 2 }
        expect(accepts(create.input, { body: { amount: 5, metadata } })).toBe(
          true,
        )
        expect(
          accepts(create.input, {
            body: { amount: 5, metadata: { weight: 'heavy' } },
          }),
        ).toBe(false)
        // `additionalProperties: false` stays closed.
        expect(accepts(create.output, { id: 'p1' })).toBe(true)
        expect(accepts(create.output, { id: 'p1', fee: 3 })).toBe(false)
      },
    ),
  60_000,
)

it.live(
  'still rejects an unknown key on the SDK input wrapper',
  () =>
    withGeneratedSchemas(
      'inline-object-undeclared-keys.json',
      'resources/payments/payments',
      'paymentsSchemas',
      ({ schemas }) => {
        const list = schemas.listPayments!
        const create = schemas.createPayment!
        expect(accepts(list.input, { page: 2 })).toBe(true)
        expect(accepts(list.input, { page: 2, pgae: 3 })).toBe(false)
        expect(accepts(list.input, { page: 'two' })).toBe(false)
        expect(
          accepts(create.input, { body: { amount: 5 }, formData: {} }),
        ).toBe(false)
      },
    ),
  60_000,
)
