/**
 * Regression for everything derived from the SDK's call paths when it is
 * generated with `grouping: 'tag'` (issue 62): the `@example` of each method,
 * the README, the docs pages and the docs preview must print the path the
 * emitter allocated, because one stamp on the operation decides all of them.
 *
 * `tag-grouped-dotted-paths.json` is described in `tag-grouping.spec.ts`. The
 * preview is rendered twice: from the generated docs artifacts, and from the
 * OpenAPI document alone, where `previewResourcePaths.ts` has to place each
 * raw operation the way the parser does.
 */
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { expect, it } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import { createRenderedDocsPreview } from '../../src/generator/generate/docs/preview'
import { modelPreviewFixture, previewFixture } from './docs-preview-harness'
import {
  contentOf,
  generateFixture,
  rendering,
} from './generated-names-harness'

/** Slack-like contract shared with `tag-grouping.spec.ts`. */
const fixture = 'tag-grouped-dotted-paths.json'

/** Resource file and the call its methods are reached by in tag mode. */
const tagCalls = [
  ['resources/chat/chat.ts', 'sdk.chat.chatPostMessage('],
  ['resources/chat/chat.ts', 'sdk.chat.getHeaders1('],
  ['resources/admin-apps/admin-apps.ts', 'sdk.adminApps.adminAppsApprove('],
  ['resources/user-groups/user-groups.ts', 'sdk.userGroups.usergroupsList('],
  ['resources/client/client.ts', 'sdk.client1.clientList('],
  ['resources/files-upload/files-upload.ts', 'sdk.filesUpload.filesUpload('],
] as const

/** Calls the default grouping prints for the same operations; none may survive in tag mode. */
const pathCalls = [
  'sdk.chatPostMessage.',
  'sdk.adminAppsApprove.',
  'sdk.usergroupsList.',
  'sdk.clientList.',
]

it.live(
  'prints the allocated call path in examples, docs pages and the preview',
  () =>
    Effect.gen(function* () {
      const { files } = yield* generateFixture(fixture, { grouping: 'tag' })
      const preview = yield* previewFixture(fixture, { grouping: 'tag' })
      const docs = files
        .filter((file) => file.path.startsWith('docs/'))
        .map((file) => file.content)
        .join('\n')
      for (const [path, call] of tagCalls) {
        expect(contentOf(files, path)).toContain(call)
        expect(docs).toContain(call)
        expect(preview).toContain(call)
      }
      const everything = files.map((file) => file.content).join('\n')
      for (const call of pathCalls) {
        expect(everything).not.toContain(call)
        expect(preview).not.toContain(call)
      }
    }).pipe(Effect.provide(rendering)),
  120_000,
)

it.live(
  'uses a tag resource for the README examples',
  () =>
    Effect.gen(function* () {
      const { files } = yield* generateFixture(fixture, { grouping: 'tag' })
      const readme = contentOf(files, 'README.md')
      expect(readme).toContain('await sdk.chat.getHeaders1(')
      for (const call of pathCalls) expect(readme).not.toContain(call)
      expect(readme).not.toContain('sdk.chatHeaders.')
    }).pipe(Effect.provide(rendering)),
  120_000,
)

it('places raw operations like the parser when the preview has no artifacts', () => {
  const openApi = JSON.parse(
    readFileSync(
      fileURLToPath(new URL(`../fixtures/openapi/${fixture}`, import.meta.url)),
      'utf8',
    ),
  )
  const render = (grouping: 'path' | 'tag') =>
    JSON.stringify(
      createRenderedDocsPreview({ artifacts: [], grouping, openApi }),
    )
  const byTag = render('tag')
  expect(byTag).toContain('sdk.chat.chatPostMessage(')
  expect(byTag).toContain('sdk.userGroups.usergroupsCreate(')
  expect(byTag).toContain('sdk.client1.clientList(')
  expect(byTag).toContain('sdk.filesUpload.filesUpload(')
  expect(byTag).not.toContain('sdk.chatPostMessage.')
  expect(render('path')).toContain('sdk.chatPostMessage.chat.chatPostMessage(')
})

it.live(
  'prints the tag-mode call in the preview the documentation model carries',
  () =>
    Effect.gen(function* () {
      const preview = yield* modelPreviewFixture(fixture, { grouping: 'tag' })
      expect(preview).toContain('sdk.chat.chatPostMessage(')
      for (const call of pathCalls) expect(preview).not.toContain(call)
    }).pipe(Effect.provide(rendering)),
  120_000,
)
