/**
 * Resolve path parameter names from the supplied openapi parsing inputs.
 * @param operationPath - Source or generated operation path used for attribution and lookup.
 * @returns The `string[]` result.
 */
export const getPathParameterNames = (operationPath: string): string[] => {
  const names = new Set<string>()
  const matcher = /\{([^{}]+)\}/g
  let match = matcher.exec(operationPath)

  while (match) {
    const name = match[1]?.trim()
    if (name) {
      names.add(name)
    }
    match = matcher.exec(operationPath)
  }

  return [...names]
}
