/**
 * Regression for sibling paths that reduce to one identifier (issue 65).
 *
 * `sibling-paths-one-identifier.json` has `/items/headers1` beside
 * `/items/headers-1` and `/items/Headers_1`, and a top-level `/logs1` beside
 * `/logs-1`. The property names were already kept apart, but the class
 * (`Headers1Resource`), the schema registry (`headers1Schemas`) and the
 * namespace class (`Logs1`) were derived a second time from the raw names
 * and came out twice, so the SDK did not compile. Every derived name must
 * now follow the one allocation: distinct, the same in the SDK files, the
 * method examples, the docs pages and the docs preview, in both grouping
 * modes, and the SDK must type-check. Which sibling keeps the plain name
 * must not depend on the order of the paths in the document: the one whose
 * path segment already is the identifier keeps it, and the document with its
 * paths reversed gives the same files, call paths and warnings.
 */
import { expect, it } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import { previewFixture } from './docs-preview-harness'
import {
  contentOf,
  declaredNames,
  generateFixture,
  rendering,
  repeated,
} from './generated-names-harness'
import { projectTypeErrors } from './type-check-harness'

/** Contract whose sibling resources and namespaces share an identifier. */
const fixture = 'sibling-paths-one-identifier.json'

/** Both values of the `grouping` option; the collisions come from paths, so both must hold. */
const groupings = ['path', 'tag'] as const

it.live.each(groupings)(
  'gives siblings that share an identifier distinct classes, registries and files (%s)',
  (grouping) =>
    Effect.gen(function* () {
      const { files } = yield* generateFixture(fixture, { grouping })
      const items = contentOf(files, 'resources/items/index.ts')
      expect(items).toContain('public headers1: Headers1Resource;')
      expect(items).toContain('public headers11: Headers11Resource;')
      expect(items).toContain("from './headers11.schemas';")
      expect(repeated(declaredNames(items))).toEqual([])
      expect(
        contentOf(files, 'resources/items/headers11.schemas.ts'),
      ).toContain('export const headers11Schemas = {')
      const entry = contentOf(files, 'index.ts')
      expect(entry).toContain('public logs1: Logs1;')
      expect(entry).toContain('public logs11: Logs11;')
      expect(entry).toContain("from './resources/logs11/index';")
      expect(projectTypeErrors(files)).toEqual([])
    }).pipe(Effect.provide(rendering)),
  120_000,
)

it.live.each(groupings)(
  'prints the renamed call paths in examples, docs pages and the preview (%s)',
  (grouping) =>
    Effect.gen(function* () {
      const { files } = yield* generateFixture(fixture, { grouping })
      const preview = yield* previewFixture(fixture, { grouping })
      const docs = files
        .filter((file) => file.path.startsWith('docs/'))
        .map((file) => file.content)
        .join('\n')
      const calls = [
        ['resources/items/headers1.ts', 'sdk.items.headers1.listHeaderOnes('],
        [
          'resources/items/headers11.ts',
          'sdk.items.headers11.createHeaderDashOne(',
        ],
        ['resources/logs1/logs1.ts', 'sdk.logs1.listLogOnes('],
        ['resources/logs11/logs11.ts', 'sdk.logs11.listLogDashOnes('],
        [
          'resources/logs11/entries.ts',
          'sdk.logs11.entries.listLogDashOneEntries(',
        ],
      ] as const
      for (const [path, call] of calls) {
        expect(contentOf(files, path)).toContain(call)
        expect(docs).toContain(call)
        expect(preview).toContain(call)
      }
    }).pipe(Effect.provide(rendering)),
  120_000,
)

it.live.each(groupings)(
  'chooses the same names when the paths are listed in the opposite order (%s)',
  (grouping) =>
    Effect.gen(function* () {
      const forward = yield* generateFixture(fixture, { grouping })
      const backward = yield* generateFixture(fixture, {
        grouping,
        reversePaths: true,
      })
      const paths = (files: typeof forward.files) =>
        files.map((file) => file.path).sort()
      // Resource files print each method's own call path; the README picks its sample from the first path.
      const calls = (files: typeof forward.files) =>
        [
          ...new Set(
            files
              .filter((file) => file.path.startsWith('resources/'))
              .flatMap((file) => file.content.match(/sdk(\.\w+)+\(/g) ?? []),
          ),
        ].sort()
      expect(paths(backward.files)).toEqual(paths(forward.files))
      expect(calls(backward.files)).toEqual(calls(forward.files))
      expect(calls(forward.files)).toContain(
        'sdk.items.headers1.listHeaderOnes(',
      )
      const warnings = (issues: typeof forward.issues) =>
        issues.map((issue) => issue.message).sort()
      expect(warnings(backward.issues)).toEqual(warnings(forward.issues))
      expect(warnings(forward.issues)).toContain(
        'Resource "Headers_1" under "items" reduces to "headers1", the name of its sibling "headers1", so it is generated as "headers11": call sdk.items.headers11; sdk.items.headers1 is "headers1".',
      )
    }).pipe(Effect.provide(rendering)),
  120_000,
)
