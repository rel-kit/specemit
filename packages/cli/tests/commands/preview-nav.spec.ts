/**
 * Spec for the Docs sidebar built from `meta.json` files, including entries
 * people write by hand and ones that name nothing.
 */
import { expect, it } from '@effect/vitest'
import type { DocsPage } from '@specemit/preview-viewer'
import { folderItems } from '../../src/preview/preview.docs.nav'

/**
 * A page at a path below `docs/reference/`.
 * @param id - The path, also used as id and title.
 * @returns The entry for the folder's page map.
 */
const page = (id: string): readonly [string, DocsPage] => [
  id,
  { id, kind: 'page', title: id, file: `${id}.mdx`, markdown: '' },
]

/**
 * Sidebar ids for a root `meta.json`.
 * @param pages - Its `pages` entries.
 * @returns Ids in display order.
 */
const ids = (...pages: ReadonlyArray<string>) =>
  folderItems(
    {
      pages: new Map(['index', 'guide', 'pet/add', 'pet/get'].map(page)),
      metas: new Map([['', { pages }]]),
    },
    '',
  ).map(({ id }) => id)

it('orders, hides, inlines and fills in entries', () => {
  expect(ids('guide', '...')).toEqual(['guide', 'index', 'group:pet'])
  expect(ids('!guide', '...')).toEqual(['index', 'group:pet'])
  expect(ids('---Label---', '...pet')).toEqual(['pet/add', 'pet/get'])
})

it('skips entries that name nothing, such as an empty one', () => {
  expect(ids('', 'missing', '...missing', 'guide')).toEqual(['guide'])
})
