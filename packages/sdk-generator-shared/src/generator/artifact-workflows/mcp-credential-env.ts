/**
 * Names the environment variables a generated MCP server reads its API
 * credentials from. `mcpAuthentication` in `mcp-options.ts` builds a base
 * from the security scheme name (`api_key` gives `SPECEMIT_API_KEY`) and
 * appended the credential kind to it, which gave `SPECEMIT_API_KEY_KEY` for
 * the most common scheme name. `credentialVariable` leaves the kind out when
 * the base already ends with it and keeps every name of one server distinct.
 * Pure apart from the `taken` set the caller owns.
 */

/**
 * Name one credential variable.
 * @param base - Variable prefix built from the scheme name, such as `SPECEMIT_API_KEY`.
 * @param kind - Credential kind: `KEY`, `TOKEN`, `USERNAME` or `PASSWORD`.
 * @param taken - Names already given in this server; the result is added to it.
 * @returns `<base>` when it already ends in `_<kind>`, else `<base>_<kind>`. When that name is taken, the long form is used, then the long form with the lowest free number from 2.
 */
export const credentialVariable = (
  base: string,
  kind: string,
  taken: Set<string>,
): string => {
  const long = `${base}_${kind}`
  const short = base.endsWith(`_${kind}`) ? base : long
  let name = [short, long].find((candidate) => !taken.has(candidate))
  for (let suffix = 2; name === undefined; suffix += 1)
    if (!taken.has(`${long}_${suffix}`)) name = `${long}_${suffix}`
  taken.add(name)
  return name
}
