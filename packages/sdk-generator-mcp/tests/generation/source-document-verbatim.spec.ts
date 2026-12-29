/**
 * Spec for the copy of the specification an MCP project can include
 * (`includeSource`). `openapi.json` is the normalized document in its
 * canonical encoding, the same bytes the `openapi` and `scalar` targets
 * write, so a hash of the file identifies the document. The formatter that
 * lays out every other generated file must leave it byte for byte (issue
 * 67), while the files around it are formatted.
 */
import { expect, it } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import { check } from 'prettier'
import { prettierOptionsFor } from '@specemit/sdk-generator-shared/formatting/code-formatter.config'
import { stableJson } from '@specemit/sdk-generator-shared/generator/artifact-workflows/core'
import { generateFixture } from './harness'

it.live(
  'writes the included specification byte for byte beside formatted files',
  () =>
    Effect.gen(function* () {
      const generated = yield* generateFixture(
        // A core fixture whose short `required` arrays Prettier would join onto one line.
        '../../../sdk-generator-core/tests/fixtures/openapi/form-body-nested-shapes.json',
        { includeSource: true },
      )
      const text = (path: string) =>
        String(generated.files.find((file) => file.path === path)?.content)
      const source = text('openapi.json')
      expect(source).toBe(stableJson(JSON.parse(source)))
      // The canonical encoding is not Prettier's layout, so a formatted copy would have other bytes.
      expect(
        yield* Effect.promise(() =>
          check(source, prettierOptionsFor('openapi.json')),
        ),
      ).toBe(false)
      expect(generated.manifest.files.map((file) => file.path)).toContain(
        'openapi.json',
      )
      const manifestText = text('package.json')
      expect(
        yield* Effect.promise(() =>
          check(manifestText, prettierOptionsFor('package.json')),
        ),
      ).toBe(true)
      expect(generated.formatting.failures).toEqual([])
    }),
  60_000,
)
