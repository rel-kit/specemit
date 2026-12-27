import { isRecord } from './core'

/**
 * Normalize public name according to the portable generator contract.
 * @param name - Name used by this operation; casing and escaping follow the owning domain rules.
 * @returns The `string` result.
 */
const normalizePublicName = (name: string): string =>
  name
    .trim()
    .replace(/[^a-z0-9]/gi, '')
    .toLocaleLowerCase('en-US')

/**
 * Json pointer token for portable generator contracts.
 * @param value - Value examined or transformed by the declared operation.
 * @returns The `string` result.
 */
const jsonPointerToken = (value: string): string =>
  value.replace(/~/g, '~0').replace(/\//g, '~1')

/**
 * Rewrite refs for portable generator contracts.
 * @param value - Value examined or transformed by the declared operation.
 * @param refs - Referenced model identities retained during traversal.
 * @returns The `unknown` result.
 */
const rewriteRefs = (
  value: unknown,
  refs: ReadonlyMap<string, string>,
): unknown => {
  if (Array.isArray(value)) {
    return value.map((item) => rewriteRefs(item, refs))
  }

  if (!isRecord(value)) {
    return value
  }

  return Object.fromEntries(
    Object.entries(value).map(([key, entry]) => [
      key,
      key === '$ref' && typeof entry === 'string'
        ? refs.get(entry) ?? entry
        : rewriteRefs(entry, refs),
    ]),
  )
}

/**
 * Rename component entries for portable generator contracts.
 * @param entries - Entries selected for ordered mapping, grouping or emission.
 * @param refPrefix - Reference path prefix used for model-name resolution.
 * @param nameForCollision - Proposed name used to allocate a collision-safe public identifier.
 * @param names - Proposed names used for deterministic public identity allocation.
 * @returns The `{ entries: Record<string, unknown>; refs: Map<string, string>; }` result.
 */
const renameComponentEntries = (
  entries: Record<string, unknown>,
  refPrefix: string,
  nameForCollision: (name: string) => string,
  names: {
    /**
     * Reserved retained by the portable generator contract.
     */
    reserved: ReadonlySet<string>

    /**
     * Used retained by the portable generator contract.
     */
    used: Set<string>
  },
): {
  /**
   * Entries retained by the portable generator contract.
   */
  entries: Record<string, unknown>

  /**
   * Refs retained by the portable generator contract.
   */
  refs: Map<string, string>
} => {
  const refs = new Map<string, string>()

  /**
   * Renamed entries for portable generator contracts.
   */
  const renamedEntries = Object.fromEntries(
    Object.entries(entries).map(([name, entry]) => {
      const normalized = normalizePublicName(nameForCollision(name))
      let nextName = name

      if (names.used.has(normalized)) {
        let suffix = 1
        do {
          nextName = `${name}${suffix}`
          suffix += 1
        } while (
          names.used.has(normalizePublicName(nameForCollision(nextName))) ||
          names.reserved.has(normalizePublicName(nameForCollision(nextName)))
        )
      }

      names.used.add(normalizePublicName(nameForCollision(nextName)))

      if (nextName !== name) {
        refs.set(
          `${refPrefix}/${jsonPointerToken(name)}`,
          `${refPrefix}/${jsonPointerToken(nextName)}`,
        )
      }

      return [nextName, entry]
    }),
  )

  return { entries: renamedEntries, refs }
}

/**
 * Prepare sdk projection for portable generator contracts.
 * @param parsed - Previously decoded contract representation.
 * @returns The `{ document: Record<string, unknown>; sourceReferences: ReadonlyMap<string, string>; }` result.
 */
export const prepareSdkProjection = (
  parsed: Record<string, unknown>,
): {
  /**
   * Document retained by the portable generator contract.
   */
  document: Record<string, unknown>

  /**
   * Source references retained by the portable generator contract.
   */
  sourceReferences: ReadonlyMap<string, string>
} => {
  const components = isRecord(parsed.components) ? parsed.components : undefined
  const schemas = isRecord(components?.schemas) ? components.schemas : undefined
  const parameters = isRecord(components?.parameters)
    ? components.parameters
    : undefined

  if (!components || (!schemas && !parameters)) {
    return { document: structuredClone(parsed), sourceReferences: new Map() }
  }

  const refs = new Map<string, string>()
  const names = {
    reserved: new Set([
      ...Object.keys(schemas ?? {}).map(normalizePublicName),
      ...Object.keys(parameters ?? {}).map((name) =>
        normalizePublicName(`Parameter${name}`),
      ),
    ]),
    used: new Set<string>(),
  }
  const renamedSchemas = schemas
    ? renameComponentEntries(
        schemas,
        '#/components/schemas',
        (name) => name,
        names,
      )
    : undefined
  const renamedParameters = parameters
    ? renameComponentEntries(
        parameters,
        '#/components/parameters',
        (name) => `Parameter${name}`,
        names,
      )
    : undefined

  renamedSchemas?.refs.forEach((value, key) => refs.set(key, value))
  renamedParameters?.refs.forEach((value, key) => refs.set(key, value))

  if (!refs.size) {
    return { document: structuredClone(parsed), sourceReferences: new Map() }
  }

  const document = rewriteRefs(
    {
      ...parsed,
      components: {
        ...components,
        ...(renamedSchemas ? { schemas: renamedSchemas.entries } : {}),
        ...(renamedParameters ? { parameters: renamedParameters.entries } : {}),
      },
    },
    refs,
  ) as Record<string, unknown>
  return {
    document,
    sourceReferences: new Map(
      [...refs].map(([source, output]) => [output, source]),
    ),
  }
}
