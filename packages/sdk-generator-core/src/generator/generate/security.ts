import type {
  Dictionary,
  RawSecurityRequirement,
  RawSecurityScheme,
  RawOperation,
  NormalizedSecurityScheme,
  NormalizedSecurityRequirement,
} from './security.types'
export type {
  NormalizedSecurityScheme,
  NormalizedSecurityRequirement,
} from './security.types'
import type { OpenApi, Operation } from '../../openapi/index'
import { normalizeMarkdownText } from '@specemit/sdk-generator-shared/generator/generate/docs/markdown'

/**
 * Operation methods used by SDK generation.
 */
const operationMethods = new Set([
  'delete',
  'get',
  'head',
  'options',
  'patch',
  'post',
  'put',
  'trace',
])

/**
 * Test object under the SDK generation contract.
 * @param value - Value examined or transformed by the declared operation.
 * @returns True when the documented predicate holds; false otherwise.
 */
const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/**
 * Resolve security schemes from the supplied SDK generation inputs.
 * @param openApi - OpenAPI document used to resolve models, references and operation semantics.
 * @returns The `Dictionary<RawSecurityScheme>` result.
 */
const getSecuritySchemes = (
  openApi: OpenApi | Record<string, unknown>,
): Dictionary<RawSecurityScheme> => {
  const sourceDocument = openApi as Record<string, unknown>
  const components = isObject(sourceDocument.components)
    ? sourceDocument.components
    : undefined
  const source =
    (isObject(components?.securitySchemes)
      ? components.securitySchemes
      : undefined) ??
    (isObject(sourceDocument.securityDefinitions)
      ? sourceDocument.securityDefinitions
      : undefined)

  return (source ?? {}) as Dictionary<RawSecurityScheme>
}

/**
 * Resolve global security from the supplied SDK generation inputs.
 * @param openApi - OpenAPI document used to resolve models, references and operation semantics.
 * @returns The `RawSecurityRequirement[]` result.
 */
const getGlobalSecurity = (
  openApi: OpenApi | Record<string, unknown>,
): RawSecurityRequirement[] =>
  (Array.isArray((openApi as Record<string, unknown>).security)
    ? (openApi as Record<string, unknown>).security
    : []) as RawSecurityRequirement[]

/**
 * Resolve raw operation from the supplied SDK generation inputs.
 * @param openApi - OpenAPI document used to resolve models, references and operation semantics.
 * @param operation - Operation identity or model selected by the owning workflow.
 * @returns The `RawOperation | undefined` result.
 */
const getRawOperation = (
  openApi: OpenApi | Record<string, unknown>,
  operation: Pick<Operation, 'method' | 'path'>,
): RawOperation | undefined => {
  const paths = isObject((openApi as Record<string, unknown>).paths)
    ? ((openApi as Record<string, unknown>).paths as Dictionary<
        Record<string, unknown>
      >)
    : {}
  const pathItem = paths[operation.path]
  if (!isObject(pathItem)) {
    return undefined
  }

  const rawOperation = pathItem[operation.method.toLowerCase()]
  return isObject(rawOperation) ? (rawOperation as RawOperation) : undefined
}

/**
 * Resolve operation security from the supplied SDK generation inputs.
 * @param openApi - OpenAPI document used to resolve models, references and operation semantics.
 * @param operation - Operation identity or model selected by the owning workflow.
 * @returns The `RawSecurityRequirement[]` result.
 */
const getOperationSecurity = (
  openApi: OpenApi | Record<string, unknown>,
  operation?: Pick<Operation, 'method' | 'path'> | RawOperation | undefined,
): RawSecurityRequirement[] => {
  if (!operation) {
    return getGlobalSecurity(openApi)
  }

  const rawOperation =
    'method' in operation && 'path' in operation
      ? getRawOperation(openApi, operation)
      : operation

  if (rawOperation && 'security' in rawOperation) {
    return Array.isArray(rawOperation.security) ? rawOperation.security : []
  }

  return getGlobalSecurity(openApi)
}

/**
 * Normalize scheme according to the SDK generation contract.
 * @param name - Name used by this operation; casing and escaping follow the owning domain rules.
 * @param scheme - Authentication scheme selected from the contract.
 * @returns The `NormalizedSecurityScheme` result.
 */
const normalizeScheme = (
  name: string,
  scheme: RawSecurityScheme | undefined,
): NormalizedSecurityScheme => ({
  bearerFormat: scheme?.bearerFormat,
  description: normalizeMarkdownText(scheme?.description),
  in: scheme?.in,
  key: scheme?.name,
  name,
  scheme: scheme?.scheme,
  type: scheme?.type ?? name,
})

/**
 * Collect security requirements for SDK generation.
 * @param openApi - OpenAPI document used to resolve models, references and operation semantics.
 * @param operation - Operation identity or model selected by the owning workflow.
 * @returns The `NormalizedSecurityRequirement[]` result.
 */
export const collectSecurityRequirements = (
  openApi: OpenApi | Record<string, unknown>,
  operation?: Pick<Operation, 'method' | 'path'> | RawOperation | undefined,
): NormalizedSecurityRequirement[] => {
  const schemes = getSecuritySchemes(openApi)
  const requirements = getOperationSecurity(openApi, operation)

  return requirements
    .map((requirement) => ({
      schemes: Object.keys(requirement).map((name) =>
        normalizeScheme(name, schemes[name]),
      ),
    }))
    .filter((requirement) => requirement.schemes.length > 0)
}

/**
 * Test security requirements under the SDK generation contract.
 * @param openApi - OpenAPI document used to resolve models, references and operation semantics.
 * @param operation - Operation identity or model selected by the owning workflow.
 * @returns True when the documented predicate holds; false otherwise.
 */
const hasSecurityRequirements = (
  openApi: OpenApi | Record<string, unknown>,
  operation?: Pick<Operation, 'method' | 'path'> | RawOperation | undefined,
): boolean => collectSecurityRequirements(openApi, operation).length > 0

/**
 * Collect operation security map for SDK generation.
 * @param openApi - OpenAPI document used to resolve models, references and operation semantics.
 * @returns The `Map<string, NormalizedSecurityRequirement[]>` result.
 */
export const collectOperationSecurityMap = (
  openApi: OpenApi | Record<string, unknown>,
): Map<string, NormalizedSecurityRequirement[]> => {
  const paths = isObject((openApi as Record<string, unknown>).paths)
    ? ((openApi as Record<string, unknown>).paths as Dictionary<
        Record<string, unknown>
      >)
    : {}
  const map = new Map<string, NormalizedSecurityRequirement[]>()

  Object.entries(paths).forEach(([operationPath, pathItem]) => {
    Object.entries(pathItem).forEach(([method, value]) => {
      if (!operationMethods.has(method.toLowerCase()) || !isObject(value)) {
        return
      }
      map.set(
        `${method.toUpperCase()} ${operationPath}`,
        collectSecurityRequirements(openApi, value as RawOperation),
      )
    })
  })

  return map
}

/**
 * Format security scheme for SDK generation.
 * @param scheme - Authentication scheme selected from the contract.
 * @returns The `string` result.
 */
const formatSecurityScheme = (scheme: NormalizedSecurityScheme): string => {
  const details = [
    scheme.type,
    scheme.scheme,
    scheme.key ? `${scheme.in ?? 'header'} ${scheme.key}` : undefined,
    scheme.description,
  ].filter(Boolean)

  return details.length ? `${scheme.name}: ${details.join(' ')}` : scheme.name
}

/**
 * Format security usage for SDK generation.
 * @param scheme - Authentication scheme selected from the contract.
 * @returns The `string` result.
 */
export const formatSecurityUsage = (
  scheme: NormalizedSecurityScheme,
): string => {
  if (scheme.type === 'apiKey') {
    const location = scheme.in ?? 'header'
    const key = scheme.key ?? scheme.name
    return `${scheme.name}: ${location} ${key}`
  }

  if (scheme.type === 'http' && scheme.scheme?.toLowerCase() === 'basic') {
    return `${scheme.name}: Authorization: Basic <credentials>`
  }

  if (
    scheme.type === 'http' ||
    scheme.type === 'oauth2' ||
    scheme.type === 'openIdConnect'
  ) {
    return `${scheme.name}: Authorization: Bearer <token>`
  }

  if (scheme.type === 'basic') {
    return `${scheme.name}: Authorization: Basic <credentials>`
  }

  return formatSecurityScheme(scheme)
}

/**
 * Quote for SDK generation.
 * @param value - Value examined or transformed by the declared operation.
 * @returns The `string` result.
 */
const quote = (value: string): string =>
  `'${value.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`

/**
 * Property for SDK generation.
 * @param key - Identity used for lookup, matching or stable indexing.
 * @param value - Value examined or transformed by the declared operation.
 * @returns The `string | undefined` result.
 */
const property = (
  key: string,
  value: string | undefined,
): string | undefined =>
  value === undefined || value === '' ? undefined : `${key}: ${quote(value)}`

/**
 * Build security requirements literal while retaining the SDK generation conventions.
 * @param requirements - Declared requirements whose members must be satisfied together.
 * @returns The `string` result.
 */
const renderSecurityRequirementsLiteral = (
  requirements: readonly NormalizedSecurityRequirement[],
): string => {
  if (!requirements.length) {
    return '[]'
  }

  return `[${requirements
    .map(
      (requirement) =>
        `{ schemes: [${requirement.schemes
          .map((scheme) => {
            /**
             * Properties for SDK generation.
             */
            const properties = [
              property('name', scheme.name),
              property('type', scheme.type),
              property('scheme', scheme.scheme),
              property('in', scheme.in),
              property('key', scheme.key),
            ].filter((item): item is string => Boolean(item))

            return `{ ${properties.join(', ')} }`
          })
          .join(', ')}] }`,
    )
    .join(', ')}]`
}

/**
 * Build auth config example while retaining the SDK generation conventions.
 * @param requirements - Declared requirements whose members must be satisfied together.
 * @returns The `Record<string, unknown>` result.
 */
const createAuthConfigExample = (
  requirements: readonly NormalizedSecurityRequirement[],
): Record<string, unknown> => {
  const example: Record<string, unknown> = {}

  requirements[0]?.schemes.forEach((scheme) => {
    if (scheme.type === 'http' && scheme.scheme?.toLowerCase() === 'basic') {
      example[scheme.name] = {
        password: 'YOUR_PASSWORD',
        username: 'YOUR_USERNAME',
      }
      return
    }

    if (scheme.type === 'apiKey') {
      example[scheme.name] = 'YOUR_API_KEY'
      return
    }

    example[scheme.name] = 'YOUR_BEARER_TOKEN'
  })

  return example
}
