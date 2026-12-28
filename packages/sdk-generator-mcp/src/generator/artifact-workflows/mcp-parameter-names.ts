/**
 * Chooses distinct tool-input names for the parameters of one operation whose
 * wire names produce the same identifier. Real contracts do this on purpose:
 * Twilio declares `StartTime`, `StartTime<` and `StartTime>` as three query
 * parameters, and many contracts repeat a name in the path and the query.
 * `disambiguateParameterNames` leaves every unambiguous parameter untouched,
 * so a contract without collisions generates exactly as before, and records
 * each chosen name under `x-specemit-input-name` (see `mcp-input-names.ts` in
 * the shared package). The wire name is never changed. All functions are pure.
 */
import { toIdentifier } from '@specemit/sdk-generator-shared/generator/generate/oopUtils'
import { mcpInputNameExtension } from '@specemit/sdk-generator-shared/generator/artifact-workflows/mcp-input-names'
import type { JsonObject } from '@specemit/sdk-generator-shared/generator/artifact-workflows/types'
import type { ParameterRename } from './mcp-parameter-names.types'

/** Parameter locations in the order the tool input lists them. */
const locations = ['path', 'query', 'header', 'cookie']

/** Comparison and filter suffixes spelled out, longest symbol first. */
const operatorWords: ReadonlyArray<readonly [string, string]> = [
  ['<=', ' lte '],
  ['>=', ' gte '],
  ['!=', ' ne '],
  ['<', ' lt '],
  ['>', ' gt '],
  ['=', ' eq '],
  ['!', ' not '],
  ['~', ' like '],
  ['*', ' all '],
]

/**
 * Identifier of a wire name, as every parameter gets when nothing collides.
 * @param parameter - OpenAPI parameter object.
 * @returns The camel-cased identifier.
 */
const baseName = (parameter: JsonObject): string =>
  toIdentifier(String(parameter.name), 'parameter')

/**
 * Identifier of a wire name with its operator symbols spelled out.
 * @param name - Wire name, such as `StartTime<`.
 * @returns The identifier, such as `startTimeLt`.
 */
const spelledName = (name: string): string =>
  toIdentifier(
    operatorWords.reduce(
      (text, [symbol, word]) => text.replaceAll(symbol, word),
      name,
    ),
    'parameter',
  )

/**
 * Candidate names for a colliding parameter, most readable first.
 * @param parameter - OpenAPI parameter object.
 * @returns The spelled-out identifier, then the same identifier with its location. Both are camel-cased identifiers, which the embedded SDK keeps as they are.
 */
const candidates = (parameter: JsonObject): ReadonlyArray<string> => {
  const spelled = spelledName(String(parameter.name))
  const located = toIdentifier(
    `${spelled} ${String(parameter.in)}`,
    'parameter',
  )
  return [spelled, located]
}

/**
 * First free name for a colliding parameter.
 * @param parameter - OpenAPI parameter object.
 * @param taken - Names already assigned in this operation.
 * @returns A candidate, or the spelled-out identifier with the lowest free number from 2.
 */
const freeName = (parameter: JsonObject, taken: ReadonlySet<string>) => {
  const options = candidates(parameter)
  const free = options.find((name) => !taken.has(name))
  if (free !== undefined) return free
  let suffix = 2
  while (taken.has(`${options[0]}${suffix}`)) suffix += 1
  return `${options[0]}${suffix}`
}

/**
 * Give each parameter a distinct input name.
 * @param parameters - The operation's public parameters in declaration order.
 * @returns The parameters in the same order, renamed ones carrying `x-specemit-input-name`, and one entry per rename. Parameters whose identifier is unique are returned as the same objects.
 */
export const disambiguateParameterNames = (
  parameters: ReadonlyArray<JsonObject>,
): {
  /** Parameters in the input order. */
  readonly parameters: ReadonlyArray<JsonObject>
  /** Renames in tool-input order; empty when no identifier was shared. */
  readonly renames: ReadonlyArray<ParameterRename>
} => {
  const ordered = locations.flatMap((location) =>
    parameters.filter((parameter) => parameter.in === location),
  )
  const counts = new Map<string, number>()
  for (const parameter of ordered)
    counts.set(baseName(parameter), (counts.get(baseName(parameter)) ?? 0) + 1)
  // Unambiguous names are reserved first, so a renamed parameter never takes one.
  const taken = new Set(
    ordered.map(baseName).filter((name) => counts.get(name) === 1),
  )
  const chosen = new Map<JsonObject, string>()
  const renames: ParameterRename[] = []
  for (const parameter of ordered) {
    const base = baseName(parameter)
    if (counts.get(base) === 1) continue
    const name = freeName(parameter, taken)
    taken.add(name)
    if (name === base) continue
    chosen.set(parameter, name)
    renames.push({
      wireName: String(parameter.name),
      location: String(parameter.in),
      sharedName: base,
      inputName: name,
    })
  }
  return {
    parameters: parameters.map((parameter) => {
      const name = chosen.get(parameter)
      return name === undefined
        ? parameter
        : { ...parameter, [mcpInputNameExtension]: name }
    }),
    renames,
  }
}
