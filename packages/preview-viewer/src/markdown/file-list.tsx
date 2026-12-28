/** Shows a nested list of file names, such as the overview's "Reference File Tree", as a file tree. */
import {
  FileTree,
  FileTreeFile,
  FileTreeFolder,
} from '@specemit/ui/components/ai-elements/file-tree'
import { FileText } from 'lucide-react'
import type { ListItem } from './blocks.types'

/** An item that is one code span: a file, or a folder ending in `/`. */
const fileName = /^`([^`]+?)\/?`$/

/**
 * Whether every item of a nested list names a file or folder.
 * @param items - List items.
 * @returns `true` for a list with at least one folder and only names.
 */
export const isFileList = (items: ReadonlyArray<ListItem>): boolean => {
  const onlyNames = (list: ReadonlyArray<ListItem>): boolean =>
    list.every(
      (item) => fileName.test(item.content) && onlyNames(item.children),
    )
  return items.some((item) => item.children.length > 0) && onlyNames(items)
}

/**
 * The name an item shows.
 * @param item - List item.
 * @returns The name without backticks and trailing slash.
 */
const nameOf = (item: ListItem): string =>
  fileName.exec(item.content)?.[1] ?? item.content

/**
 * Folders open at first: down to the first level with several entries.
 * @param items - Items of a folder.
 * @param parent - Path of the folder.
 * @returns Paths of the folders to open.
 */
const openPaths = (items: ReadonlyArray<ListItem>, parent = ''): string[] => {
  const [only] = items
  if (!only || items.length > 1) return []
  const path = parent + nameOf(only)
  return [path, ...openPaths(only.children, `${path}/`)]
}

/** A folder with its entries, or a file. */
const FileNode = ({
  item,
  parent,
}: {
  readonly item: ListItem
  readonly parent: string
}) => {
  const name = nameOf(item)
  const path = parent + name
  return item.children.length > 0 ? (
    <FileTreeFolder name={name} path={path}>
      {item.children.map((child) => (
        <FileNode item={child} key={child.content} parent={`${path}/`} />
      ))}
    </FileTreeFolder>
  ) : (
    <FileTreeFile
      icon={<FileText aria-hidden="true" className="size-4 text-slate-500" />}
      name={name}
      path={path}
    />
  )
}

/** The file tree. */
export const FileList = ({
  items,
}: {
  readonly items: ReadonlyArray<ListItem>
}) => (
  <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
    <FileTree defaultExpanded={new Set(openPaths(items))}>
      {items.map((item) => (
        <FileNode item={item} key={item.content} parent="" />
      ))}
    </FileTree>
  </div>
)
