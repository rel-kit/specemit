/**
 * Gives the parameters of one operation distinct names in the generated
 * method input. Wire names that differ only by an operator (`DateSent`,
 * `DateSent<`, `DateSent>`) or only by location (`id` in the path and in the
 * query) camel-case to the same identifier; `postprocess.ts` used to append
 * `1`, `2` without saying so. `disambiguateOperationParameters` follows the
 * rule of the MCP target (`mcp-parameter-names.ts`): a parameter whose
 * identifier is unique keeps it; a colliding one takes its name with the
 * operator spelled out (`dateSentLt`), then that name with its location
 * (`idQuery`), and a number only when both are taken. Both targets give the
 * names out in the order of `parameterLocations.ts` in the shared package, so
 * the path keeps `id` even when the query declares it first. `parameterRenameIssue`
 * reports the renames of one operation as a non-blocking generation issue.
 * The wire name (`prop`) is never changed. Pure and synchronous.
 */
import type { GenerationIssue } from '@specemit/sdk-generator-shared/types/issues'
import { toIdentifier } from '@specemit/sdk-generator-shared/generator/generate/oopUtils'
import { spellOperators } from '@specemit/sdk-generator-shared/generator/generate/operatorNames'
import { inLocationOrder } from '@specemit/sdk-generator-shared/generator/generate/parameterLocations'
import type { Operation, OperationParameter } from '../../index'
import { operationPointer } from '../parser/parseLocation'
import type { ParameterNaming, ParameterRename } from './parameterNames.types'
export type * from './parameterNames.types'

/** Code of the issue that lists the renamed parameters of one operation. */
export const parameterRenamedCode = 'SDK_PARAMETER_NAME_DISAMBIGUATED'

/**
 * Pick the first free name for a colliding parameter.
 * @param parameter - Parsed parameter; `prop` is its wire name.
 * @param taken - Names already assigned in this operation.
 * @returns The spelled-out identifier, else the same with the location, else the spelled-out identifier with the lowest free number from 2.
 */
const freeName = (
  parameter: OperationParameter,
  taken: ReadonlySet<string>,
): string => {
  const spelled = toIdentifier(spellOperators(parameter.prop), 'parameter')
  const located = toIdentifier(`${spelled} ${parameter.in}`, 'parameter')
  const free = [spelled, located].find((name) => !taken.has(name))
  if (free !== undefined) return free
  let suffix = 2
  while (taken.has(`${spelled}${suffix}`)) suffix += 1
  return `${spelled}${suffix}`
}

/**
 * Give each parameter of an operation a distinct input name.
 * @param parameters - The operation's parameters in declared order, the request body included.
 * @param body - The operation's request body, when it has one. An OpenAPI 3 form body is parsed with `in: 'formData'`, like a Swagger 2 form field, so only its identity tells it apart.
 * @returns The new name of each renamed parameter and one record per rename. A request body is never renamed and never makes a parameter collide: a query parameter called `formData` beside a form body keeps its name, as in the MCP target. Every parameter whose name is unique keeps it, and those names are never given to a renamed parameter. Colliding names are given out by location (path, query, header, cookie), not by declared order, as the MCP target does.
 */
export const disambiguateOperationParameters = (
  parameters: ReadonlyArray<OperationParameter>,
  body?: OperationParameter | null,
): ParameterNaming => {
  // The method input calls a request body `body` (`operationInputKey.ts`), so
  // its parsed name competes with no parameter and is left out of the count.
  const named = parameters.filter(
    (parameter) => parameter !== body && parameter.in !== 'body',
  )
  const counts = new Map<string, number>()
  for (const { name } of named) counts.set(name, (counts.get(name) ?? 0) + 1)
  const isFixed = (parameter: OperationParameter): boolean =>
    counts.get(parameter.name) === 1
  const taken = new Set(named.filter(isFixed).map(({ name }) => name))
  const names = new Map<OperationParameter, string>()
  const renames: ParameterRename[] = []
  for (const parameter of inLocationOrder(named, ({ in: at }) => at)) {
    if (isFixed(parameter)) continue
    const inputName = freeName(parameter, taken)
    taken.add(inputName)
    if (inputName === parameter.name) continue
    names.set(parameter, inputName)
    renames.push({
      wireName: parameter.prop,
      location: parameter.in,
      sharedName: parameter.name,
      inputName,
    })
  }
  return { names, renames }
}

/**
 * Report the renamed parameters of one operation.
 * @param operation - Parsed operation the parameters belong to.
 * @param renames - Renames from `disambiguateOperationParameters`; not empty.
 * @returns A non-blocking warning naming each wire name with its generated input name; its pointer is the operation's JSON Pointer.
 */
export const parameterRenameIssue = (
  operation: Operation,
  renames: ReadonlyArray<ParameterRename>,
): GenerationIssue => {
  const shared = [...new Set(renames.map((rename) => rename.sharedName))]
  const listed = renames
    .map(
      ({ wireName, location, inputName }) =>
        `${location} "${wireName}" is "${inputName}"`,
    )
    .join(', ')
  return {
    blocking: false,
    code: parameterRenamedCode,
    message: `Parameters of ${operation.method} ${operation.path} share the input name ${shared.map((name) => `"${name}"`).join(', ')}: ${listed}. The names sent on the wire are unchanged.`,
    severity: 'warning',
    sourceLocation: {
      kind: 'operation',
      operationId: operation.id ?? undefined,
      operationName: operation.name,
      pointer: operationPointer(operation.path, operation.method),
    },
  }
}
