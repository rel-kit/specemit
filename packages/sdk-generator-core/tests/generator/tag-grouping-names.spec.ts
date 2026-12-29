/**
 * Regression for the names `grouping: 'tag'` gives and takes (issue 62
 * review), on `tag-grouped-odd-tags.json`:
 *
 * - `日本語` and `中文` used to reduce to one placeholder group, `api`. A tag
 *   with no name of its own (also `123`, an emoji, `default`) now gives no
 *   group: its operation keeps its path-based place and the note names the
 *   tag. An accented tag is transliterated (`Ünïcode tag`, `unicodeTag`).
 * - A class can hold operations of two services. The untagged `/items`
 *   operation `foo` lands in the class of the tag `items`, which has its own
 *   `foo` and an operation really named `foo1`. The tagged operations keep
 *   their names although the untagged one comes first in the document, and
 *   the untagged one becomes `foo2`, not a second `foo1`.
 * - The same collision exists without the option: untagged `/widgets` and
 *   the `widgets`-tagged `/widgets/x` share a class in `path` mode too.
 *
 * The specs generate the SDK with the real generator and type-check it with
 * the real compiler; the wording of the note is checked on its own.
 */
import { expect, it } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import {
  methodRenameCode,
  tagGroupingSummaryCode,
} from '@specemit/sdk-generator-shared/generator/generate/sdkGrouping'
import { tagGroupingMessage } from '../../src/generator/generate/tagGrouping'
import {
  contentOf,
  generateFixture,
  rendering,
} from './generated-names-harness'
import { projectTypeErrors } from './type-check-harness'

/** Contract with odd tags and cross-service name collisions; see the file header. */
const fixture = 'tag-grouped-odd-tags.json'

/** Counts of a run where nothing kept a path-based place. */
const allGrouped = { untagged: 0, unusable: 0, unusableTags: [] }

it.live(
  'gives a tag without a name of its own no group and names it',
  () =>
    Effect.gen(function* () {
      const { files, issues } = yield* generateFixture(fixture, {
        grouping: 'tag',
      })
      const entry = contentOf(files, 'index.ts')
      expect(entry).toContain('public unicodeTag: ')
      expect(entry).not.toContain('public api: ')
      expect(
        contentOf(files, 'resources/unicode-tag/unicode-tag.ts'),
      ).toContain('sdk.unicodeTag.accented(')
      const note = issues.find((issue) => issue.code === tagGroupingSummaryCode)
      expect(note?.details).toEqual({
        grouped: 4,
        groups: 3,
        untagged: 2,
        unusable: 5,
        unusableTags: ['日本語', '中文', '123', '🎉', 'default'],
        fallback: 7,
      })
      expect(note?.message).toBe(
        'Grouped 4 of 11 operations by tag into 3 resources; 2 without a tag and 5 with no usable tag ("日本語", "中文", "123", "🎉", "default") kept their path-based place.',
      )
      expect(projectTypeErrors(files)).toEqual([])
    }).pipe(Effect.provide(rendering)),
  120_000,
)

it.live(
  'renames the untagged operation, past a name that really exists',
  () =>
    Effect.gen(function* () {
      const { files, issues } = yield* generateFixture(fixture, {
        grouping: 'tag',
      })
      const items = contentOf(files, 'resources/items/items.ts')
      for (const method of ['foo', 'foo1', 'foo2'])
        expect(items.split(`async ${method}(`)).toHaveLength(2)
      // `GET /x` and `GET /z` are the tagged ones; `GET /items` comes first in the document.
      expect(items).toMatch(/async foo\([^]*?'\/x'/)
      expect(items).toMatch(/async foo2\([^]*?'\/items'/)
      const renamed = issues
        .filter((issue) => issue.code === methodRenameCode)
        .map((issue) => issue.message)
      expect(renamed).toEqual([
        'Resolved duplicate operation export name "foo" as "foo2".',
        'Resolved duplicate operation export name "list" as "list1".',
      ])
    }).pipe(Effect.provide(rendering)),
  60_000,
)

it.live(
  'renames a method two services put in one class without the option',
  () =>
    Effect.gen(function* () {
      const { files, issues } = yield* generateFixture(fixture)
      const widgets = contentOf(files, 'resources/widgets/widgets.ts')
      expect(widgets.split('async list(')).toHaveLength(2)
      expect(widgets).toMatch(/async list1\([^]*?'\/widgets'/)
      expect(
        issues
          .filter((issue) => issue.code === methodRenameCode)
          .map((issue) => issue.message),
      ).toEqual(['Resolved duplicate operation export name "list" as "list1".'])
      expect(projectTypeErrors(files)).toEqual([])
    }).pipe(Effect.provide(rendering)),
  120_000,
)

it('writes the note with singular nouns and only the clauses that apply', () => {
  expect(tagGroupingMessage({ grouped: 1, groups: 1, ...allGrouped })).toBe(
    'Grouped 1 of 1 operation by tag into 1 resource.',
  )
  expect(
    tagGroupingMessage({ grouped: 3, groups: 2, ...allGrouped, untagged: 1 }),
  ).toBe(
    'Grouped 3 of 4 operations by tag into 2 resources; 1 without a tag kept its path-based place.',
  )
  expect(
    tagGroupingMessage({
      grouped: 0,
      groups: 0,
      untagged: 0,
      unusable: 7,
      unusableTags: ['1', '2', '3', '4', '5', '6', '7'],
    }),
  ).toBe(
    'Grouped 0 of 7 operations by tag into 0 resources; 7 with no usable tag ("1", "2", "3", "4", "5", 2 more) kept their path-based place.',
  )
})
