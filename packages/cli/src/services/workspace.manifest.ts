/**
 * Reads the parts of a `package.json` the workspace code needs. The file
 * belongs to the user, so decoding is lenient: a missing file or invalid JSON
 * gives none, and an entry of an unexpected type is left out instead of
 * failing. Callers treat none as "not a package".
 */
import * as Effect from 'effect/Effect'
import * as Option from 'effect/Option'
import * as Schema from 'effect/Schema'
import type { JsonRecord, JsonValue } from '../json.types'
import type {
  DependencyGroup,
  PackageManifest,
  WorkspaceDeps,
} from './workspace.types'

/** Any JSON object; its members are narrowed one by one below. */
const JsonObjectText = Schema.fromJsonString(
  Schema.Record(Schema.String, Schema.Json),
)

/** Dependency groups, in the order they are searched. */
export const dependencyGroups: ReadonlyArray<DependencyGroup> = [
  'dependencies',
  'devDependencies',
  'peerDependencies',
  'optionalDependencies',
]

/**
 * Tell a JSON object from the other JSON values.
 * @param value - Any JSON value, or nothing.
 * @returns Whether it is an object.
 */
export const isRecord = (value: JsonValue | undefined): value is JsonRecord =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/**
 * Keep the string members of a JSON object.
 * @param value - Value that should be an object of strings.
 * @returns Its string members; empty for anything else.
 */
const stringRecord = (
  value: JsonValue | undefined,
): Readonly<Record<string, string>> =>
  isRecord(value)
    ? Object.fromEntries(
        Object.entries(value).filter(
          (entry): entry is [string, string] => typeof entry[1] === 'string',
        ),
      )
    : {}

/**
 * Keep the strings of a JSON array.
 * @param value - Value that should be an array of strings.
 * @returns Its strings; empty for anything else.
 */
const stringArray = (value: JsonValue | undefined): ReadonlyArray<string> =>
  Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string')
    : []

/**
 * Narrow a parsed `package.json`.
 * @param json - The parsed object.
 * @returns The parts the CLI reads.
 */
const toManifest = (json: JsonRecord): PackageManifest => {
  const { name, workspaces } = json
  return {
    name:
      typeof name === 'string' && name !== ''
        ? Option.some(name)
        : Option.none(),
    scripts: stringRecord(json['scripts']),
    groups: {
      dependencies: stringRecord(json['dependencies']),
      devDependencies: stringRecord(json['devDependencies']),
      peerDependencies: stringRecord(json['peerDependencies']),
      optionalDependencies: stringRecord(json['optionalDependencies']),
    },
    workspaces: stringArray(
      isRecord(workspaces) ? workspaces['packages'] : workspaces,
    ),
    hasPrettierKey: json['prettier'] !== undefined,
  }
}

/**
 * Read a file that may be missing.
 * @param deps - Platform services and the root.
 * @param file - Path relative to the root.
 * @returns Its text, or none when it cannot be read.
 */
export const readOptionalText = (deps: WorkspaceDeps, file: string) =>
  deps.fs.readFileString(deps.path.join(deps.root, file)).pipe(Effect.option)

/**
 * Parse the text of a `package.json`.
 * @param text - File contents.
 * @returns The object, or none for invalid JSON or another kind of value.
 */
export const decodeObject = (text: string): Option.Option<JsonRecord> =>
  Schema.decodeUnknownOption(JsonObjectText)(text)

/**
 * Read one `package.json`.
 * @param deps - Platform services and the root.
 * @param file - Path relative to the root.
 * @returns What it declares and its `packageManager` field, or none when it is missing or not a JSON object.
 */
export const readPackageManifest = Effect.fn('Workspace.readManifest')(
  function* (deps: WorkspaceDeps, file: string) {
    const text = yield* readOptionalText(deps, file)
    return Option.map(Option.flatMap(text, decodeObject), (json) => {
      const field = json['packageManager']
      return {
        manifest: toManifest(json),
        packageManager:
          typeof field === 'string' ? Option.some(field) : Option.none(),
      }
    })
  },
)
