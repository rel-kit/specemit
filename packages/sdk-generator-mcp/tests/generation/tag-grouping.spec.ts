/**
 * Spec for an MCP project whose embedded SDK is generated with
 * `grouping: 'tag'` (issue 62). The project imports one resource class per
 * domain from `src/sdk/resources/` and registers its tools on it, so the
 * option moves those files and imports: `/chat.postMessage` tagged `chat`
 * lives in `resources/chat/chat.ts` where the default writes
 * `resources/chat-post-message/chat.ts`. The tool names come from the
 * operations and must not change.
 *
 * `tag-grouped-dotted-paths.json` has dotted single-segment paths, two tags
 * that reduce to one identifier, a tag named like the entry class's `client`,
 * an operation named like the base member `getHeaders`, an untagged
 * operation, and an untagged `/chat` operation that lands in the `chat`
 * class beside the tag's own operation of the same name; the two must stay
 * two methods of that class. The tag-mode project is
 * type-checked with the real compiler, and its diagnostics carry the SDK's
 * `SDK_GROUPED_BY_TAG` note.
 */
import { expect, it } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import { tagGroupingSummaryCode } from '@specemit/sdk-generator-shared/generator/generate/sdkGrouping.constants'
import { generateFixture, toolNames, verifyFixture } from './harness'

/** Slack-like contract; see the file header. */
const fixture = 'tag-grouped-dotted-paths.json'

/**
 * List the tool registration files of a generated project.
 * @param result - Generator result.
 * @returns Sorted paths of the `*.tools.ts` files under `src/sdk/resources/`.
 */
const toolFiles = (result: {
  readonly files: ReadonlyArray<{ readonly path: string }>
}): ReadonlyArray<string> =>
  result.files
    .map((file) => file.path)
    .filter((path) => path.endsWith('.tools.ts'))
    .sort()

it.live(
  'writes one domain per tag, registers it and compiles',
  () =>
    Effect.gen(function* () {
      const result = yield* verifyFixture(fixture, { grouping: 'tag' })
      expect(toolFiles(result)).toEqual([
        'src/sdk/resources/admin-apps/admin-apps.tools.ts',
        'src/sdk/resources/chat/chat.tools.ts',
        'src/sdk/resources/client/client.tools.ts',
        'src/sdk/resources/files-upload/files-upload.tools.ts',
        'src/sdk/resources/user-groups/user-groups.tools.ts',
      ])
      const server =
        result.files.find((file) => file.path === 'src/server.ts')?.content ??
        ''
      expect(server).toContain("from './sdk/resources/chat/chat.tools.js'")
      expect(server).not.toContain('resources/chat-post-message/')
    }),
  180_000,
)

it.live(
  'keeps the tool names and the default layout',
  () =>
    Effect.gen(function* () {
      const byTag = yield* generateFixture(fixture, { grouping: 'tag' })
      const byDefault = yield* generateFixture(fixture)
      expect(toolNames(byTag)).toEqual(toolNames(byDefault))
      expect(toolFiles(byDefault)).toContain(
        'src/sdk/resources/chat-post-message/chat.tools.ts',
      )
      const byPath = yield* generateFixture(fixture, { grouping: 'path' })
      expect(toolFiles(byPath)).toEqual(toolFiles(byDefault))
    }),
  120_000,
)

it.live(
  'keeps two same-named operations of a shared class apart and reports the grouping',
  () =>
    Effect.gen(function* () {
      const result = yield* verifyFixture(fixture, { grouping: 'tag' })
      const chat =
        result.files.find(
          (file) => file.path === 'src/sdk/resources/chat/chat.ts',
        )?.content ?? ''
      // The MCP generator names tools before the SDK is built, so the two
      // operations arrive with distinct names and neither is declared twice.
      const methods = [...chat.matchAll(/async (\w+)\(/g)].map(
        ([, name]) => name,
      )
      expect(new Set(methods).size).toBe(methods.length)
      expect(
        methods.filter((name) => name?.startsWith('chatPostMessage')),
      ).toHaveLength(2)
      const notes = result.diagnostics.filter(
        (diagnostic) => diagnostic.code === tagGroupingSummaryCode,
      )
      expect(
        notes.map(({ severity, message }) => ({ severity, message })),
      ).toEqual([
        {
          severity: 'info',
          message:
            'Grouped 7 of 9 operations by tag into 4 resources; 2 without a tag kept their path-based place.',
        },
      ])
      const byPath = yield* generateFixture(fixture)
      expect(
        byPath.diagnostics.filter(
          (diagnostic) => diagnostic.code === tagGroupingSummaryCode,
        ),
      ).toEqual([])
    }),
  180_000,
)
