/**
 * Regression for nested resources named like a member of the generated
 * `Resource` base class (issue 58). `/items/headers` used to become a
 * `headers` property on `ItemsResource`, which inherits a private `headers`
 * member, so the SDK failed to compile with TS2416. The SDK generated from
 * `nested-resource-named-like-base-member.json` is type-checked as a whole
 * with the real compiler, and the specs assert the renamed property, the
 * untouched top-level namespace of the same name, the warning, and the call
 * path the docs pages and the docs preview print. Sibling and entry-class
 * collisions are in `nested-resource-collisions.spec.ts`; the member list is
 * checked against the emitted base class in `resource-base-members.spec.ts`.
 */
import { expect, it } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import { nestedResourceRenameCode } from '../../src/generator/generate/nestedResourceNames'
import {
  contentOf,
  generateFixture,
  rendering,
} from './generated-names-harness'
import { previewFixture } from './docs-preview-harness'
import { projectTypeErrors } from './type-check-harness'

/** The SDK generated from the fixture, with the generator provided. */
const generated = generateFixture(
  'nested-resource-named-like-base-member.json',
).pipe(Effect.provide(rendering))

it.live(
  'compiles an SDK whose nested resources are named like base members',
  () =>
    Effect.gen(function* () {
      const { files } = yield* generated
      expect(projectTypeErrors(files)).toEqual([])
    }),
  120_000,
)

it.live(
  'fails to compile when the nested property keeps the base member name',
  () =>
    Effect.gen(function* () {
      const { files } = yield* generated
      const unrenamed = files.map((file) =>
        file.path === 'resources/items/index.ts'
          ? { ...file, content: file.content.replaceAll('headers1', 'headers') }
          : file,
      )
      expect(projectTypeErrors(unrenamed).join('\n')).toMatch(
        /resources\/items\/index\.ts TS2416: Property 'headers'/,
      )
    }),
  120_000,
)

it.live(
  'renames the nested property and leaves the namespace and plain names alone',
  () =>
    Effect.gen(function* () {
      const { files } = yield* generated
      const namespace = contentOf(files, 'resources/items/index.ts')
      expect(namespace).toContain('public headers1: HeadersResource;')
      expect(namespace).toContain('public query1: QueryResource;')
      expect(namespace).toContain('public parts: PartsResource;')
      expect(namespace).not.toMatch(/public (headers|query):/)
      expect(contentOf(files, 'index.ts')).toContain('public headers: Headers')
      // An operation named like a base member moves beside it as before.
      expect(contentOf(files, 'resources/items/query.ts')).toContain(
        'getQuery1(',
      )
    }),
  60_000,
)

it.live(
  'reports the original and generated name of each renamed resource',
  () =>
    Effect.gen(function* () {
      const { issues } = yield* generated
      const renames = issues.filter(
        (issue) => issue.code === nestedResourceRenameCode,
      )
      expect(
        renames.map((issue) => [
          issue.severity,
          issue.blocking,
          issue.sourceLocation?.pointer,
          issue.message,
        ]),
      ).toEqual([
        [
          'warning',
          false,
          '/paths/~1items~1headers/get',
          'Resource "headers" under "items" is named like a member its namespace class already has, so it is generated as "headers1": call sdk.items.headers1 instead of sdk.items.headers.',
        ],
        [
          'warning',
          false,
          '/paths/~1items~1query/post',
          'Resource "query" under "items" is named like a member its namespace class already has, so it is generated as "query1": call sdk.items.query1 instead of sdk.items.query.',
        ],
      ])
    }),
  60_000,
)

it.live(
  'prints the renamed call path in the method example, the docs and the preview',
  () =>
    Effect.gen(function* () {
      const { files } = yield* generated
      const call = 'sdk.items.headers1.listItemHeaders('
      expect(contentOf(files, 'resources/items/headers.ts')).toContain(call)
      const page = files.find(
        (file) =>
          file.path.startsWith('docs/') &&
          file.path.endsWith('/list-item-headers.md'),
      )
      expect(page?.content).toContain(call)
      const preview = yield* previewFixture(
        'nested-resource-named-like-base-member.json',
      ).pipe(Effect.provide(rendering))
      expect(preview).toContain(call)
      expect(preview).not.toContain('sdk.items.headers.listItemHeaders(')
    }),
  120_000,
)
