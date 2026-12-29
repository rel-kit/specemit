/**
 * Regression for component types that printed an index signature as a quoted
 * property (issue 52): `{ "[key: string]": unknown }` declares one key with
 * that literal name. `dictionary-of-referenced-values.json` has a dictionary
 * component and a free-form object property; their shared types must carry
 * real index signatures.
 *
 * A real index signature also has to accept every declared property beside
 * it. `index-signature-beside-properties.json` declares string values next to
 * an integer, an array and a nullable property, which
 * `[key: string]: string | undefined` rejects (TS2411), so the value type is
 * `unknown` there and the generated types are type-checked by the compiler.
 */
import { expect, it } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import {
  contentOf,
  generateFixture,
  rendering,
} from './generated-names-harness'
import { objectTypes, typeErrors } from './type-check-harness'

it.live(
  'prints an index signature, not a property named after one',
  () =>
    Effect.gen(function* () {
      const { files } = yield* generateFixture(
        'dictionary-of-referenced-values.json',
      )
      const types = contentOf(files, 'shared.types.ts')
      expect(types).toMatch(/^\s*\[key: string\]: \(?string\)?;/m)
      expect(types).toMatch(/^\s*\[key: string\]: unknown;/m)
      expect(types).not.toMatch(/["']\[key: string\]["']/)
    }).pipe(Effect.provide(rendering)),
  60_000,
)

it.live(
  'compiles when declared properties sit beside the index signature',
  () =>
    Effect.gen(function* () {
      const { files } = yield* generateFixture(
        'index-signature-beside-properties.json',
      )
      const types = objectTypes(
        [
          contentOf(files, 'shared.types.ts'),
          contentOf(files, 'resources/counted/counted.types.ts'),
        ].join('\n'),
      )
      expect(types).toMatch(
        /note\?: string \| null;\n\s*\[key: string\]: unknown;/,
      )
      expect(types).toMatch(/name\?: string;\n\s*\[key: string\]: unknown;/)
      // A dictionary of integers alone keeps its value type, spelled `number`.
      expect(types).toMatch(
        /Counts = \{\n\s*\[key: string\]: \(?number\)? \| undefined;/,
      )
      expect(types).not.toContain('integer')
      expect(typeErrors(types)).toEqual([])
      expect(
        typeErrors(
          'type Bad = { tags?: Array<string>; [key: string]: string | undefined }',
        ),
      ).toEqual([expect.stringContaining('TS2411')])
    }).pipe(Effect.provide(rendering)),
  60_000,
)
