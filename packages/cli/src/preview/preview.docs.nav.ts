/**
 * Builds the Docs sidebar from the `meta.json` files, following Fumadocs'
 * rules for the entries Specemit writes and people commonly add: page and
 * folder names in order, `...` for everything not named, `...folder` to
 * inline a folder, `!name` to hide one, and `---Label---` separators, which
 * the sidebar does not draw. A folder without `pages` lists everything in it.
 * Pure and total: names that match nothing are skipped.
 */
import type { DocsNavItem, DocsPage } from '@specemit/preview-viewer'
import type { DocsFolder } from './preview.docs.types'

/**
 * Join a folder path and a name.
 * @param folder - Folder path; the content root is the empty path.
 * @param name - Page or folder name.
 * @returns The path below the content root.
 */
const join = (folder: string, name: string): string =>
  folder === '' ? name : `${folder}/${name}`

/**
 * Order two names of a folder.
 * @param a - Page or folder name.
 * @param b - Another name.
 * @returns Negative when `a` comes first; `index` precedes every other name.
 */
const compareNames = (a: string, b: string): number => {
  if (a === 'index') return -1
  if (b === 'index') return 1
  return a.localeCompare(b)
}

/**
 * Names of the pages and folders directly inside a folder.
 * @param source - Pages and folders by path.
 * @param folder - Folder path.
 * @returns Sorted names, `index` first.
 */
const childNames = (source: DocsFolder, folder: string): string[] => {
  const prefix = folder === '' ? '' : `${folder}/`
  const names = [...source.pages.keys()]
    .filter((path) => path.startsWith(prefix))
    .map((path) => path.slice(prefix.length).split('/')[0] ?? '')
  return [...new Set(names)].sort(compareNames)
}

/**
 * The sidebar entry of a page.
 * @param page - Page.
 * @returns Its id and title.
 */
const pageItem = (page: DocsPage): DocsNavItem => ({
  id: page.id,
  title: page.title,
})

/**
 * Sidebar entries of one page or folder name.
 * @param source - Pages and folders by path.
 * @param path - Path of the page or folder.
 * @returns The page, the group with its entries, or nothing.
 */
const namedItems = (source: DocsFolder, path: string): DocsNavItem[] => {
  const page = source.pages.get(path)
  if (page) return [pageItem(page)]
  const children = folderItems(source, path)
  if (children.length === 0) return []
  const title = source.metas.get(path)?.title ?? path.split('/').at(-1) ?? path
  return [{ id: `group:${path}`, title, children }]
}

/**
 * Sidebar entries of a folder.
 * @param source - Pages and folders by path.
 * @param folder - Folder path; empty for the content root.
 * @returns Entries in display order.
 */
export const folderItems = (
  source: DocsFolder,
  folder: string,
): DocsNavItem[] => {
  const listed = source.metas.get(folder)?.pages ?? ['...']
  const named = new Set(listed.map((entry) => entry.replace(/^(\.\.\.|!)/, '')))
  return listed.flatMap((entry) => {
    // An empty name would be the folder itself, which would list itself forever.
    if (entry === '' || entry.startsWith('!') || entry.startsWith('---'))
      return []
    if (entry === '...')
      return childNames(source, folder)
        .filter((name) => !named.has(name))
        .flatMap((name) => namedItems(source, join(folder, name)))
    if (entry.startsWith('...'))
      return folderItems(source, join(folder, entry.slice(3)))
    return namedItems(source, join(folder, entry))
  })
}
