/**
 * Regression for resource properties that collide with something other than
 * a plain `Resource` base member (issue 58 follow-up).
 *
 * `nested-resource-sibling-collisions.json` has `/items/headers` beside a
 * resource literally called `headers1`, `/items/parts` beside an operation
 * `parts` on the direct `/items` resource, and a top-level `/client`
 * namespace beside the entry class's own `client`. Each property must get
 * the next free name, the SDK must compile, and the method examples, docs
 * pages and docs preview must print the same call path.
 *
 * `namespace-without-direct-resource.json` has `/reports/headers` and
 * `/reports/query` but no `/reports` operation: the namespace class extends
 * nothing, so nothing collides and nothing may be renamed.
 */
import { expect, it } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import { nestedResourceRenameCode } from '../../src/generator/generate/nestedResourceNames'
import { previewFixture } from './docs-preview-harness'
import {
  contentOf,
  generateFixture,
  rendering,
} from './generated-names-harness'
import { projectTypeErrors } from './type-check-harness'

/** Contract with sibling, operation and entry-class collisions. */
const collisions = 'nested-resource-sibling-collisions.json'

/** Contract whose only namespace has no direct resource. */
const noDirect = 'namespace-without-direct-resource.json'

it.live(
  'gives each colliding property the next free name and compiles',
  () =>
    Effect.gen(function* () {
      const { files } = yield* generateFixture(collisions)
      const items = contentOf(files, 'resources/items/index.ts')
      expect(items).toContain('public headers1: Headers1Resource;')
      expect(items).toContain('public headers2: HeadersResource;')
      // `parts` is a method of the direct resource the namespace extends.
      expect(items).toContain('public parts1: PartsResource;')
      const entry = contentOf(files, 'index.ts')
      expect(entry).toContain('public client: Client;')
      expect(entry).toContain('public client1: ClientNamespace;')
      expect(projectTypeErrors(files)).toEqual([])
    }).pipe(Effect.provide(rendering)),
  120_000,
)

it.live(
  'reports every renamed property once',
  () =>
    Effect.gen(function* () {
      const { issues } = yield* generateFixture(collisions)
      const renames = issues.filter(
        (issue) => issue.code === nestedResourceRenameCode,
      )
      expect(renames.map((issue) => issue.details)).toEqual([
        { originalName: 'parts', generatedName: 'parts1' },
        { originalName: 'headers', generatedName: 'headers2' },
        { originalName: 'client', generatedName: 'client1' },
      ])
      expect(renames[2]?.message).toBe(
        'Namespace "client" is named like a member the SDK entry class already has, so it is generated as "client1": call sdk.client1 instead of sdk.client.',
      )
    }).pipe(Effect.provide(rendering)),
  60_000,
)

it.live(
  'prints the same call paths in examples, docs pages and the preview',
  () =>
    Effect.gen(function* () {
      const { files } = yield* generateFixture(collisions)
      const preview = yield* previewFixture(collisions)
      const docs = files
        .filter((file) => file.path.startsWith('docs/'))
        .map((file) => file.content)
        .join('\n')
      const calls = [
        ['resources/items/headers.ts', 'sdk.items.headers2.listItemHeaders('],
        [
          'resources/items/headers1.ts',
          'sdk.items.headers1.listItemHeaderOnes(',
        ],
        ['resources/items/parts.ts', 'sdk.items.parts1.listItemParts('],
        ['resources/client/pings.ts', 'sdk.client1.pings.listPings('],
      ] as const
      for (const [path, call] of calls) {
        expect(contentOf(files, path)).toContain(call)
        expect(docs).toContain(call)
        expect(preview).toContain(call)
      }
    }).pipe(Effect.provide(rendering)),
  120_000,
)

it.live(
  'renames nothing in a namespace that has no direct resource',
  () =>
    Effect.gen(function* () {
      const { files, issues } = yield* generateFixture(noDirect)
      const reports = contentOf(files, 'resources/reports/index.ts')
      expect(reports).toContain('export class Reports {')
      expect(reports).toContain('public headers: HeadersResource;')
      expect(reports).toContain('public query: QueryResource;')
      expect(contentOf(files, 'resources/reports/headers.ts')).toContain(
        'sdk.reports.headers.listReportHeaders(',
      )
      expect(
        issues.filter((issue) => issue.code === nestedResourceRenameCode),
      ).toEqual([])
      expect(projectTypeErrors(files)).toEqual([])
    }).pipe(Effect.provide(rendering)),
  120_000,
)
