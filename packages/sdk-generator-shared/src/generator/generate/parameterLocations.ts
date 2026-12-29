/**
 * The one order in which colliding parameter names are resolved. When the
 * path and the query both declare `id`, the first to be named keeps `id` and
 * the other becomes `idQuery`, so the SDK parser (`parameterNames.ts` in the
 * core package) and the MCP target (`mcp-parameter-names.ts`) must walk the
 * parameters in the same order or a tool would pass `id` where the SDK
 * method expects `idQuery`. Both read the order here: path, query, header,
 * cookie, whatever order the contract declares them in. Pure and synchronous.
 */

/** Parameter locations in the order names are given out. */
export const parameterLocations: ReadonlyArray<string> = [
  'path',
  'query',
  'header',
  'cookie',
]

/**
 * Sort parameters into the naming order.
 * @typeParam P - Parameter shape of the caller: a parsed SDK parameter or an OpenAPI parameter object.
 * @param parameters - Parameters in declared order.
 * @param locate - Reads the location (`in`) of one parameter.
 * @returns A new list by `parameterLocations`, declared order kept inside a location; parameters in any other location (a form field, a body) follow in declared order.
 */
export const inLocationOrder = <P>(
  parameters: ReadonlyArray<P>,
  locate: (parameter: P) => string,
): P[] => {
  const rank = (parameter: P): number => {
    const index = parameterLocations.indexOf(locate(parameter))
    return index < 0 ? parameterLocations.length : index
  }
  return [...parameters].sort((left, right) => rank(left) - rank(right))
}
