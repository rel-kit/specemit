/**
 * Text edits for the two files a monorepo setup changes: the workspace
 * declaration and a member's `package.json`. Every function takes the file's
 * text and returns the new text. Comments, order, indentation and line endings
 * stay as the user wrote them; only a dependency group written on one line is
 * spread over several when an entry is added to it. Nothing here reads or writes files.
 */
import * as Option from 'effect/Option'
import {
  applyEdits,
  findNodeAtLocation,
  modify,
  parseTree,
  type JSONPath,
  type ModificationOptions,
} from 'jsonc-parser'
import { isScalar, isSeq, parseDocument, Scalar, type YAMLSeq } from 'yaml'
import type { DependencyGroup } from './workspace.types'

/** YAML text that needs no quotes: a path of ordinary characters. */
const plainYaml = /^[A-Za-z0-9_][\w./-]*$/

/**
 * Describe how a JSON file is laid out.
 * @param text - File contents.
 * @returns `jsonc-parser` options matching the file's indentation and line endings.
 */
export const jsonLayout = (text: string): ModificationOptions => {
  const indent = /^([ \t]+)"/m.exec(text)?.[1] ?? '  '
  return {
    formattingOptions: {
      insertSpaces: !indent.startsWith('\t'),
      tabSize: indent.startsWith('\t') ? 1 : indent.length,
      eol: text.includes('\r\n') ? '\r\n' : '\n',
    },
  }
}

/**
 * Write a string as a YAML item in the style of another item.
 * @param value - Text of the new item.
 * @param sibling - Item whose quotes are copied.
 * @returns The YAML source; quoted when the value needs it.
 */
const yamlItem = (value: string, sibling: Scalar): string => {
  if (sibling.type === Scalar.QUOTE_SINGLE)
    return `'${value.replaceAll("'", "''")}'`
  if (sibling.type === Scalar.PLAIN && plainYaml.test(value)) return value
  return JSON.stringify(value)
}

/**
 * Insert items after the last one of a YAML list.
 * @param text - File contents.
 * @param list - The list, parsed from `text`.
 * @param values - Items to add.
 * @returns The new text, or none when the last item cannot be followed safely: there is none, or it does not stand on one line with its `-`.
 */
const appendToList = (
  text: string,
  list: YAMLSeq,
  values: ReadonlyArray<string>,
): Option.Option<string> => {
  const last = list.items.at(-1)
  if (!isScalar(last) || !last.range) return Option.none()
  const [start, end] = last.range
  const items = values.map((value) => yamlItem(value, last))
  if (list.flow)
    return Option.some(
      `${text.slice(0, end)}${items.map((item) => `, ${item}`).join('')}${text.slice(end)}`,
    )
  const lineStart = text.lastIndexOf('\n', start - 1) + 1
  const lineBreak = text.indexOf('\n', end)
  // The last line may end without a line break; then one is added before the new item.
  const lineEnd = lineBreak === -1 ? text.length : lineBreak
  const eol = text.includes('\r\n') ? '\r\n' : '\n'
  const at = text[lineEnd - 1] === '\r' ? lineEnd - 1 : lineEnd
  const marker = text.slice(lineStart, start)
  // Only `- value` on one line can be repeated; another layout would change what the file means.
  if (!/^[ \t]*-[ \t]+$/.test(marker) || text.slice(start, end).includes('\n'))
    return Option.none()
  const added = items.map((item) => `${eol}${marker}${item}`).join('')
  return Option.some(`${text.slice(0, at)}${added}${text.slice(at)}`)
}

/**
 * Add folders to `packages` in a `pnpm-workspace.yaml`.
 * @param text - File contents.
 * @param folders - Folders to add.
 * @returns The new text, or none when the file has no usable `packages` list.
 */
export const addPnpmEntries = (
  text: string,
  folders: ReadonlyArray<string>,
): Option.Option<string> => {
  const list = parseDocument(text).get('packages')
  return isSeq(list) ? appendToList(text, list, folders) : Option.none()
}

/**
 * Add folders to `workspaces` in a root `package.json`.
 * @param text - File contents.
 * @param folders - Folders to add.
 * @returns The new text, or none when `workspaces` is not a list, directly or under `packages`.
 */
export const addPackageJsonEntries = (
  text: string,
  folders: ReadonlyArray<string>,
): Option.Option<string> => {
  const tree = parseTree(text)
  if (!tree) return Option.none()
  const paths: ReadonlyArray<JSONPath> = [
    ['workspaces'],
    ['workspaces', 'packages'],
  ]
  for (const path of paths) {
    const node = findNodeAtLocation(tree, path)
    if (node?.type !== 'array') continue
    const last = node.children?.at(-1)
    if (!last) return Option.none()
    const end = last.offset + last.length
    const between = text.slice(node.offset + 1, node.children?.[0]?.offset)
    // Copying the space before the first item keeps one-line and multi-line lists as they are.
    const separator = between.trim() === '' ? between || ' ' : ' '
    const added = folders
      .map((folder) => `,${separator}${JSON.stringify(folder)}`)
      .join('')
    return Option.some(`${text.slice(0, end)}${added}${text.slice(end)}`)
  }
  return Option.none()
}

/**
 * Find where a name belongs in an alphabetical list.
 * @param names - Names already there, in file order.
 * @param name - Name to insert.
 * @returns The index of the first later name, or the end.
 */
export const sortedIndex = (
  names: ReadonlyArray<string>,
  name: string,
): number => {
  const next = names.findIndex((other) => other > name)
  return next === -1 ? names.length : next
}

/**
 * Put one dependency into `dependencies`, in alphabetical position; a missing group is added at the end of the file.
 * @param text - Contents of the `package.json`.
 * @param name - Package to depend on.
 * @param range - Version to write.
 * @param from - Group that lists the package now, whose entry is removed when it is another group.
 * @returns The new text.
 */
export const setDependency = (
  text: string,
  name: string,
  range: string,
  from: Option.Option<DependencyGroup>,
): string => {
  const options = jsonLayout(text)
  const stale = Option.filter(from, (group) => group !== 'dependencies')
  const cleaned = Option.match(stale, {
    onNone: () => text,
    onSome: (group) => {
      const before = parseTree(text)
      const entries = before && findNodeAtLocation(before, [group])?.children
      // An emptied group goes too, as the package managers do it.
      const path = entries?.length === 1 ? [group] : [group, name]
      return applyEdits(text, modify(text, path, undefined, options))
    },
  })
  const tree = parseTree(cleaned)
  const hasGroup =
    tree !== undefined && findNodeAtLocation(tree, ['dependencies'])
  // Without the group, the library would order the new group itself among the top-level keys.
  const ordering: ModificationOptions = hasGroup
    ? { ...options, getInsertionIndex: (names) => sortedIndex(names, name) }
    : options
  return applyEdits(
    cleaned,
    modify(cleaned, ['dependencies', name], range, ordering),
  )
}
