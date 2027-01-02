/**
 * Adds what a generated `package.json` needs to the one a package already has.
 * Values the user can see are never changed: a missing entry is added, and an
 * entry with another value is reported. The text is edited in place, so the
 * user's order, indentation and line endings stay. Pure and synchronous.
 */
import * as Option from 'effect/Option'
import { applyEdits, modify, type JSONPath } from 'jsonc-parser'
import type { JsonRecord, JsonValue } from '../json.types'
import type { PackageJsonMerge } from './package-json.merge.types'
import { jsonLayout, sortedIndex } from './workspace.edit'
import { decodeObject, dependencyGroups, isRecord } from './workspace.manifest'

/** Dependency group names, for a lookup by any key. */
const groupNames: ReadonlySet<string> = new Set(dependencyGroups)

/**
 * Write a key path as people read it.
 * @param path - Keys from the top of the file.
 * @returns The keys joined by dots, with a key that holds other characters in brackets.
 */
const shownPath = (path: ReadonlyArray<string>): string =>
  path
    .map((key) => (/^[\w$-]+$/.test(key) ? `.${key}` : `["${key}"]`))
    .join('')
    .replace(/^\./, '')

/**
 * Insert one missing entry.
 * @param text - File contents.
 * @param path - Key path of the entry; its parent exists.
 * @param value - Value to write.
 * @returns The new text; a dependency goes to its alphabetical place, anything else to the end.
 */
const insertEntry = (
  text: string,
  path: ReadonlyArray<string>,
  value: JsonValue,
): string => {
  const key = path.at(-1) ?? ''
  const inGroup = path.length === 2 && groupNames.has(path[0] ?? '')
  const location: JSONPath = [...path]
  return applyEdits(
    text,
    modify(text, location, value, {
      ...jsonLayout(text),
      ...(inGroup
        ? { getInsertionIndex: (names: string[]) => sortedIndex(names, key) }
        : {}),
    }),
  )
}

/**
 * Merge the entries of one object.
 * @param merge - Result so far.
 * @param existing - Object in the user's file.
 * @param generated - The same object as generated.
 * @param path - Its key path.
 * @returns The result with this object's missing entries added and its differing ones listed.
 */
const mergeObject = (
  merge: PackageJsonMerge,
  existing: JsonRecord,
  generated: JsonRecord,
  path: ReadonlyArray<string>,
): PackageJsonMerge =>
  Object.entries(generated).reduce((result, [key, value]) => {
    const entry = [...path, key]
    const current = existing[key]
    if (current === undefined)
      return {
        ...result,
        text: insertEntry(result.text, entry, value),
        addsDependency:
          result.addsDependency || dependencyGroups.some((g) => g === entry[0]),
      }
    if (isRecord(current) && isRecord(value))
      return mergeObject(result, current, value, entry)
    if (JSON.stringify(current) === JSON.stringify(value)) return result
    const difference = { key: shownPath(entry), current, needed: value }
    return { ...result, differences: [...result.differences, difference] }
  }, merge)

/**
 * Merge a generated `package.json` into the user's.
 * @param existing - Text of the user's file.
 * @param generated - Text of the generated file.
 * @returns The new text and what it keeps or gains; none when either text is not a JSON object.
 */
export const mergePackageJson = (
  existing: string,
  generated: string,
): Option.Option<PackageJsonMerge> =>
  Option.map(
    Option.all([decodeObject(existing), decodeObject(generated)]),
    ([current, wanted]) =>
      mergeObject(
        { text: existing, differences: [], addsDependency: false },
        current,
        wanted,
        [],
      ),
  )
