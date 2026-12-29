/**
 * Regression for an object that declares properties next to
 * `additionalProperties: { $ref }` (issue 61). The parser rewrote such an
 * object into a pure dictionary of the referenced component, so the declared
 * properties were missing from the shared TypeScript type and from the
 * validator of an inline response.
 *
 * `properties-beside-referenced-additional-properties.json` has that shape
 * as a component and inline in a response. The declared properties must be
 * in the type and in the validator, the undeclared keys must still be checked
 * against the component, and the generated types must compile.
 */
import { expect, it } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import {
  contentOf,
  generateFixture,
  rendering,
} from './generated-names-harness'
import { objectTypes, typeErrors } from './type-check-harness'

/** Generates the fixture's SDK; lazy, and needs the rendering Layer. */
const generated = generateFixture(
  'properties-beside-referenced-additional-properties.json',
).pipe(Effect.provide(rendering))

it.live(
  'keeps the declared properties in the type, which compiles',
  () =>
    Effect.gen(function* () {
      const { files } = yield* generated
      const types = objectTypes(
        contentOf(files, 'resources/limits/limits.types.ts'),
      )
      expect(types).toMatch(
        /ResourceList = \{\n\s*kind: string;\n\s*revision\?: number;\n\s*\[key: string\]: unknown;\n\}/,
      )
      expect(types).toMatch(/Quantity = \{\n\s*amount: string;\n\}/)
      expect(typeErrors(types)).toEqual([])
    }),
  60_000,
)

it.live(
  'keeps the declared properties in the validators and checks other keys against the component',
  () =>
    Effect.gen(function* () {
      const { files } = yield* generated
      const schemas = contentOf(files, 'resources/limits/limits.schemas.ts')
      expect(schemas).toContain(
        'export const ResourceListOutputSchema = z.lazy(() => z.object({"kind": z.string(), "revision": z.optional(z.number().int())}).catchall(',
      )
      // The inline response used to be emitted as `z.object({}).catchall(…)`.
      expect(schemas).toContain(
        'output: z.object({"kind": z.string()}).catchall(z.intersection(QuantityOutputSchema, z.looseObject({}))),',
      )
    }),
  60_000,
)
