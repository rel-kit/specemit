/**
 * Regression for an inline dictionary whose values are a bare `$ref`
 * (issue 52): `{ type: object, additionalProperties: { $ref: Pet } }` was
 * validated as an object of anything. The SDK generated from
 * `dictionary-of-referenced-values.json` checks every value against the
 * referenced component, and its TypeScript type is unchanged.
 */
import { expect, it } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import {
  recordingSdk,
  settle,
  withRuntimeSdk,
  type PetsByNameSdk,
} from './runtime-harness'

/** Fixture with one operation that returns pets keyed by name. */
const fixture = 'dictionary-of-referenced-values.json'

/**
 * Build a JSON response.
 * @param body - Value to serialize.
 * @returns A 200 response declaring JSON.
 */
const json = (body: Record<string, Record<string, string | number>>) =>
  new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  })

it.live(
  'accepts values that match the referenced component',
  () =>
    withRuntimeSdk<PetsByNameSdk>(fixture, ({ module }) =>
      Effect.gen(function* () {
        const body = { rex: { name: 'Rex' }, tom: { name: 'Tom' } }
        const { sdk } = recordingSdk(module, () => json(body))
        const { value } = yield* settle(() => sdk.pets.listPetsByName())
        expect(value).toEqual(body)
      }),
    ),
  60_000,
)

it.live(
  'rejects a value that does not match the referenced component',
  () =>
    withRuntimeSdk<PetsByNameSdk>(fixture, ({ module }) =>
      Effect.gen(function* () {
        // `throw` turns the mismatch into a rejection; the default only warns.
        const { sdk } = recordingSdk(module, () => json({ rex: { name: 7 } }), {
          validateResponses: 'throw',
        })
        // The harness files a rejection that carries `issues` under `invalid`.
        const { invalid } = yield* settle(() => sdk.pets.listPetsByName())
        expect(invalid).toBeInstanceOf(module.ResponseValidationError)
      }),
    ),
  60_000,
)
