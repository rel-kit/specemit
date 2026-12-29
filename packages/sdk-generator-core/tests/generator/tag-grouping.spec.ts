/**
 * Regression for the generator option `grouping: 'tag'` (issue 62).
 *
 * `tag-grouped-dotted-paths.json` is shaped like the Slack contract: every
 * path is one dotted segment (`/chat.postMessage`) and the tag names the
 * family (`chat`). By default each such path becomes a namespace of its own,
 * `sdk.chatPostMessage.chat.chatPostMessage`. With `grouping: 'tag'` an
 * operation lives under its first tag, `sdk.chat.chatPostMessage`. The
 * fixture also has two tags that reduce to one identifier (`User Groups`,
 * `user_groups`), an operation with two tags (`admin.apps`, `admin`), a tag
 * named like the entry class's `client`, an operation named like the base
 * member `getHeaders`, an untagged operation that keeps its path-based place,
 * and an untagged `/chat` operation whose method name is already taken in the
 * `chat` class it lands in.
 *
 * The specs generate the SDK with the real generator, read the allocated call
 * paths back from the generated files and type-check the whole SDK with the
 * real compiler. `tag-grouping-derived.spec.ts` covers the README, the docs
 * pages and the preview.
 */
import { expect, it } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import { nestedResourceRenameCode } from '../../src/generator/generate/nestedResourceNames'
import {
  methodRenameCode,
  tagGroupingSummaryCode,
} from '@specemit/sdk-generator-shared/generator/generate/sdkGrouping'
import {
  contentOf,
  generateFixture,
  rendering,
} from './generated-names-harness'
import { projectTypeErrors } from './type-check-harness'

/** Slack-like contract; see the file header. */
const fixture = 'tag-grouped-dotted-paths.json'

/** Resource class files of the SDK in tag mode: one folder per tag, plus the untagged path. */
const tagResourceFiles = [
  'resources/admin-apps/admin-apps.ts',
  'resources/chat/chat.ts',
  'resources/client/client.ts',
  'resources/files-upload/files-upload.ts',
  'resources/user-groups/user-groups.ts',
]

/**
 * List the resource class files of a generated SDK.
 * @param files - Generated files.
 * @returns Sorted paths of the class files in the folders under `resources/`: no barrel, schema or type file, and not the shared base class.
 */
const resourceFiles = (files: ReadonlyArray<{ readonly path: string }>) =>
  files
    .map((file) => file.path)
    .filter((path) => /^resources\/.+\/.+\.ts$/.test(path))
    .filter((path) => !/(index|\.schemas|\.types)\.ts$/.test(path))
    .sort()

it.live(
  'places each operation under its first tag and compiles',
  () =>
    Effect.gen(function* () {
      const { files } = yield* generateFixture(fixture, { grouping: 'tag' })
      expect(resourceFiles(files)).toEqual(tagResourceFiles)
      const chat = contentOf(files, 'resources/chat/chat.ts')
      for (const method of ['chatPostMessage', 'chatDelete', 'getHeaders1'])
        expect(chat).toContain(`async ${method}(`)
      // The second tag of an operation creates no second copy.
      expect(contentOf(files, 'resources/admin/admin.ts')).toBe('')
      const groups = contentOf(files, 'resources/user-groups/user-groups.ts')
      expect(groups).toContain('async usergroupsCreate(')
      expect(groups).toContain('async usergroupsList(')
      const entry = contentOf(files, 'index.ts')
      expect(entry).toContain('public chat: Chat;')
      expect(entry).toContain('public userGroups: UserGroups;')
      expect(entry).toContain('public client1: ClientNamespace;')
      expect(projectTypeErrors(files)).toEqual([])
    }).pipe(Effect.provide(rendering)),
  120_000,
)

it.live(
  'keeps the path-based place of an untagged operation and renames a method its class already has',
  () =>
    Effect.gen(function* () {
      const { files, issues } = yield* generateFixture(fixture, {
        grouping: 'tag',
      })
      expect(
        contentOf(files, 'resources/files-upload/files-upload.ts'),
      ).toContain('sdk.filesUpload.filesUpload(')
      // Untagged `/chat` is the `chat` class by its path, where the tag's own
      // `chatPostMessage` already exists.
      expect(contentOf(files, 'resources/chat/chat.ts')).toContain(
        'sdk.chat.chatPostMessage1(',
      )
      const renamed = issues
        .filter((issue) => issue.code === methodRenameCode)
        .map((issue) => issue.message)
      expect(renamed).toEqual([
        'Resolved duplicate operation export name "getHeaders" as "getHeaders1".',
        'Resolved duplicate operation export name "chatPostMessage" as "chatPostMessage1".',
      ])
    }).pipe(Effect.provide(rendering)),
  60_000,
)

it.live(
  'reports once how many operations were grouped by tag and by path',
  () =>
    Effect.gen(function* () {
      const { issues } = yield* generateFixture(fixture, { grouping: 'tag' })
      const notes = issues.filter(
        (issue) => issue.code === tagGroupingSummaryCode,
      )
      expect(notes).toHaveLength(1)
      expect(notes[0]?.severity).toBe('info')
      expect(notes[0]?.blocking).toBe(false)
      expect(notes[0]?.details).toEqual({
        grouped: 7,
        groups: 4,
        untagged: 2,
        unusable: 0,
        unusableTags: [],
        fallback: 2,
      })
      expect(notes[0]?.message).toBe(
        'Grouped 7 of 9 operations by tag into 4 resources; 2 without a tag kept their path-based place.',
      )
      const renames = issues.filter(
        (issue) => issue.code === nestedResourceRenameCode,
      )
      expect(renames.map((issue) => issue.details)).toEqual([
        { originalName: 'client', generatedName: 'client1' },
      ])
    }).pipe(Effect.provide(rendering)),
  60_000,
)

it.live(
  'leaves the default output unchanged and unreported',
  () =>
    Effect.gen(function* () {
      const byDefault = yield* generateFixture(fixture)
      const byPath = yield* generateFixture(fixture, { grouping: 'path' })
      expect(byDefault.files).toEqual(byPath.files)
      expect(resourceFiles(byDefault.files)).toContain(
        'resources/chat-post-message/chat.ts',
      )
      expect(
        contentOf(byDefault.files, 'resources/chat-post-message/chat.ts'),
      ).toContain('sdk.chatPostMessage.chat.chatPostMessage(')
      expect(
        byDefault.issues.filter(
          (issue) => issue.code === tagGroupingSummaryCode,
        ),
      ).toEqual([])
      expect(projectTypeErrors(byDefault.files)).toEqual([])
    }).pipe(Effect.provide(rendering)),
  120_000,
)
