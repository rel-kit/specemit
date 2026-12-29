import type { PostmanRequestOrigin } from './postman-input.types'
export type { PostmanRequestOrigin } from './postman-input.types'
import Ajv from 'ajv-draft-04'
import addFormats from 'ajv-formats'
import {
  convert,
  extractPathFromUrl,
  normalizePath,
} from '@scalar/postman-to-openapi'
import { parse as parseJsonWithComments, type ParseError } from 'jsonc-parser'
import { repairApiKeyScheme } from './postman-apikey-auth'
import { bareCredential, redactBodySecrets } from './postman-body-secrets'
import { redactSavedResponse } from './postman-saved-responses'
import {
  inferRequestBodySchema,
  markJsonRawBody,
} from './postman-single-bodies'
import { applyRequestCredentials } from './postman-credential-schemes'
import { mergedRequestDiagnostics } from './postman-merged-diagnostics'
import {
  applyMergedRequests,
  findMergedOperations,
} from './postman-merged-requests'
import { assignPostmanOperationIds } from './postman-operation-names'
import {
  credentialNotice,
  findRequestCredentials,
} from './postman-request-credentials'
import type { RequestCredential } from './postman-request-credentials.types'
import schema20 from './schemas/postman-v2.0.0.json'
import schema21 from './schemas/postman-v2.1.0.json'
import {
  isRecord,
  pointerToken,
  record,
  stableJson,
  workflowFailure,
} from '@specemit/sdk-generator-shared/generator/artifact-workflows/core'
import type {
  ArtifactDiagnostic,
  JsonObject,
} from '@specemit/sdk-generator-shared/generator/artifact-workflows/types'

// These are the unmodified official schemas; no network resolution occurs at runtime.
/**
 * Validator used by postman conversion.
 */
const validator = new Ajv({
  strict: false,
  allErrors: false,
  validateFormats: true,
})
addFormats(validator)

/**
 * Validators used by postman conversion.
 */
const validators = {
  '2.0': validator.compile(schema20),
  '2.1': validator.compile(schema21),
}

/**
 * Validate postman collection for postman conversion.
 * @param collection - Postman collection used as the conversion or synchronization input.
 * @returns The `"2.0" | "2.1"` result.
 */
export const validatePostmanCollection = (
  collection: JsonObject,
): '2.0' | '2.1' => {
  const schema = String(record(collection.info).schema ?? '')
  const version =
    /^https?:\/\/schema\.getpostman\.com\/json\/collection\/v2\.0\.0\/collection\.json$/.test(
      schema,
    )
      ? '2.0'
      : /^https?:\/\/schema\.getpostman\.com\/json\/collection\/v2\.1\.0\/collection\.json$/.test(
            schema,
          )
        ? '2.1'
        : undefined
  if (!version)
    throw workflowFailure(
      'INVALID_POSTMAN_VERSION',
      'postman-import',
      'Expected an official Postman Collection v2.0 or v2.1 schema identifier.',
      '/info/schema',
    )
  if (!validators[version](collection))
    throw workflowFailure(
      'INVALID_POSTMAN_COLLECTION',
      'postman-import',
      'Collection does not conform to the official Postman schema.',
      validators[version].errors?.[0]?.instancePath,
    )
  return version
}

/**
 * Collection requests for postman conversion.
 * @param collection - Postman collection used as the conversion or synchronization input.
 * @returns The `PostmanRequestOrigin[]` result.
 */
export const collectionRequests = (
  collection: JsonObject,
): PostmanRequestOrigin[] => {
  const requests: PostmanRequestOrigin[] = []

  /**
   * Traverse nested postman conversion data using the owning operation's recursion state.
   * @param items - Input collection whose members are selected or transformed by this helper.
   * @param parent - Containing model or declaration used to resolve nested context.
   * @param pointer - JSON Pointer identifying the relevant source location.
   * @returns Completion after the synchronous state change or validation.
   */
  const visit = (items: unknown, parent: number[], pointer: string): void => {
    if (!Array.isArray(items)) return
    items.forEach((raw, index) => {
      const item = record(raw)
      const indexPath = [...parent, index]
      const location = `${pointer}/item/${index}`
      if (Array.isArray(item.item)) visit(item.item, indexPath, location)
      else if (item.request)
        requests.push({
          pointer: location,
          indexPath,
          name:
            typeof item.name === 'string'
              ? item.name
              : `request-${requests.length + 1}`,
        })
    })
  }
  visit(collection.item, [], '')
  return requests
}

/**
 * Sensitive name used by postman conversion.
 */
const sensitiveName =
  /authorization|password|passwd|secret|token|api[-_]?key|cookie/i

/**
 * Oauth metadata used by postman conversion.
 */
const oauthMetadata = new Set([
  'authUrl',
  'authorizationUrl',
  'accessTokenUrl',
  'tokenUrl',
  'scope',
  'grant_type',
  'addTokenTo',
  'client_authentication',
])

/**
 * Placeholder for postman conversion.
 * @param name - Name used by this operation; casing and escaping follow the owning domain rules.
 * @returns The `string` result.
 */
const placeholder = (name: string) =>
  `{{SPECEMIT_${
    name
      .toUpperCase()
      .replace(/[^A-Z0-9_]/g, '_')
      .slice(0, 60) || 'CREDENTIAL'
  }}}`

/**
 * Normalize json request body according to the postman conversion contract.
 * @param request - Request options or validated product request consumed by this boundary.
 * @param pointer - JSON Pointer identifying the relevant source location.
 * @param note - Explanatory diagnostic or documentation text.
 * @returns Completion after the synchronous state change or validation.
 */
const normalizeJsonRequestBody = (
  request: JsonObject,
  pointer: string,
  note: (
    code: string,
    message: string,
    pointer: string,
    dropped?: boolean,
  ) => void,
): void => {
  const body = record(request.body)
  if (body.mode !== 'raw' || typeof body.raw !== 'string') return
  const raw = body.raw.trim()
  if (!raw || (!raw.startsWith('{') && !raw.startsWith('['))) return
  try {
    JSON.parse(raw)
    return
  } catch {
    const errors: ParseError[] = []
    const parsed = parseJsonWithComments(raw, errors, {
      allowTrailingComma: true,
    })
    if (!errors.length && (Array.isArray(parsed) || isRecord(parsed))) {
      body.raw = stableJson(parsed)
      note(
        'POSTMAN_JSON_COMMENTS_REMOVED',
        'JSON comments were removed so the request example can be represented as a typed payload.',
        `${pointer}/body/raw`,
        false,
      )
      return
    }
    note(
      'POSTMAN_JSON_BODY_UNPARSED',
      'The raw JSON request example is invalid and remains an untyped string.',
      `${pointer}/body/raw`,
      false,
    )
  }
}

/**
 * Form example object for postman conversion.
 * @param value - Value examined or transformed by the declared operation.
 * @returns The `JsonObject | undefined` result.
 */
const formExampleObject = (value: unknown): JsonObject | undefined => {
  if (
    !Array.isArray(value) ||
    value.some((entry) => !isRecord(entry) || typeof entry.key !== 'string')
  )
    return undefined
  const result: JsonObject = {}
  for (const entry of value) {
    if (!isRecord(entry) || entry.disabled === true) continue
    const key = String(entry.key)
    const next =
      entry.value ?? (entry.type === 'file' ? '<inline file data>' : '')
    const previous = result[key]
    result[key] =
      previous === undefined
        ? next
        : Array.isArray(previous)
          ? [...previous, next]
          : [previous, next]
  }
  return result
}

/**
 * Normalize request examples according to the postman conversion contract.
 * @param operation - Operation identity or model selected by the owning workflow.
 * @returns Completion after the synchronous state change or validation.
 */
const normalizeRequestExamples = (operation: JsonObject): void => {
  const content = record(record(operation.requestBody).content)
  for (const [mediaType, rawMedia] of Object.entries(content)) {
    const media = record(rawMedia)
    for (const example of Object.values(record(media.examples))) {
      const exampleObject = record(example)
      if (
        (mediaType === 'application/json' || mediaType.endsWith('+json')) &&
        typeof exampleObject.value === 'string'
      ) {
        try {
          exampleObject.value = JSON.parse(exampleObject.value)
        } catch {
          continue
        }
      }
      if (
        mediaType === 'application/x-www-form-urlencoded' ||
        mediaType === 'multipart/form-data'
      ) {
        const normalized = formExampleObject(exampleObject.value)
        if (normalized) exampleObject.value = normalized
      }
    }
  }
}

/**
 * Strip executable collection behavior and credentials on a private working copy.
 * @param source - Source data or source identity consumed by this operation.
 * @returns The `{ collection: JsonObject; diagnostics: ArtifactDiagnostic[]; origins: PostmanRequestOrigin[]; }` result.
 */
export const preparePostmanImport = (
  source: JsonObject,
): {
  /**
   * Collection retained by the postman conversion contract.
   */
  collection: JsonObject

  /**
   * Ordered contract diagnostics with stable codes, severity and source attribution.
   */
  diagnostics: ArtifactDiagnostic[]

  /**
   * Origins retained by the postman conversion contract.
   */
  origins: PostmanRequestOrigin[]

  /**
   * Credentials the requests send as a header or query parameter, read before
   * redaction; each names the security scheme that replaces its field.
   */
  credentials: RequestCredential[]
} => {
  validatePostmanCollection(source)
  const collection = structuredClone(source)
  const diagnostics: ArtifactDiagnostic[] = []
  // Read before redaction: the value tells a bearer token from a basic one.
  const credentials = findRequestCredentials(collection)
  const schemeNotices = new Map(
    credentials.map((item) => [item.fieldPointer, credentialNotice(item)]),
  )
  const secrets = new Map<string, string>()
  const variables = new Map<string, JsonObject>()
  if (Array.isArray(collection.variable))
    for (const variable of collection.variable) {
      if (isRecord(variable) && typeof variable.key === 'string')
        variables.set(variable.key, variable)
    }

  /**
   * Note for postman conversion.
   * @param code - Code supplied to this operation under its declared contract.
   * @param message - Human-readable diagnostic text; telemetry omits sensitive payloads.
   * @param pointer - JSON Pointer identifying the relevant source location.
   * @param dropped - Removed or unsupported entries recorded as diagnostics.
   * @returns Completion after the synchronous state change or validation.
   */
  const note = (
    code: string,
    message: string,
    pointer: string,
    dropped = true,
  ): void => {
    diagnostics.push({
      code,
      message,
      pointer,
      severity: 'warning',
      phase: 'postman-import',
      ...(dropped ? { dropped: true } : {}),
    })
  }

  /**
   * Redact for postman conversion.
   * @param value - Value examined or transformed by the declared operation.
   * @param name - Name used by this operation; casing and escaping follow the owning domain rules.
   * @returns The `string` result.
   */
  const redact = (value: unknown, name: string): string => {
    const replacement = placeholder(name)
    if (typeof value === 'string' && value.length) {
      const variable = /^\{\{([^{}]+)\}\}$/.exec(value)
      const resolved = variable && variables.get(variable[1]!)
      if (resolved && typeof resolved.value === 'string') {
        secrets.set(resolved.value, replacement)
        resolved.value = replacement
      }
      if (!value.startsWith('{{')) secrets.set(value, replacement)
      // `Bearer abc…` is also scrubbed where the token appears on its own.
      const bare = bareCredential(value)
      if (bare) secrets.set(bare, replacement)
    }
    return replacement
  }

  /**
   * Traverse nested postman conversion data using the owning operation's recursion state.
   * @param value - Value examined or transformed by the declared operation.
   * @param pointer - JSON Pointer identifying the relevant source location.
   * @returns Completion after the synchronous state change or validation.
   */
  const visit = (value: unknown, pointer: string): void => {
    if (!isRecord(value)) return
    if (value.event !== undefined) {
      note(
        'POSTMAN_SCRIPTS_DROPPED',
        'Scripts, request chaining and runner behavior are not part of the executable API contract.',
        `${pointer}/event`,
      )
      delete value.event
    }
    const auth = record(value.auth)
    if (typeof auth.type === 'string' && auth.type !== 'noauth') {
      note(
        'POSTMAN_AUTH_PLACEHOLDERS',
        'Authentication values were replaced with runtime placeholders.',
        `${pointer}/auth`,
        false,
      )
      const entries = auth[auth.type]
      if (Array.isArray(entries))
        for (const entry of entries) {
          if (
            isRecord(entry) &&
            typeof entry.key === 'string' &&
            !(auth.type === 'apikey' && ['key', 'in'].includes(entry.key)) &&
            !(auth.type === 'oauth2' && oauthMetadata.has(entry.key))
          )
            entry.value = redact(entry.value, `${auth.type}_${entry.key}`)
        }
    }
    if (
      typeof value.key === 'string' &&
      sensitiveName.test(value.key) &&
      !(/\/auth\/oauth2\/\d+$/.test(pointer) && oauthMetadata.has(value.key)) &&
      value.value !== undefined
    ) {
      value.value = redact(value.value, value.key)
      note(
        'POSTMAN_CREDENTIAL_REDACTED',
        schemeNotices.get(pointer) ??
          'A credential field was replaced with a runtime placeholder.',
        pointer,
        false,
      )
    }
    if (value.mode === 'raw' && typeof value.raw === 'string') {
      // A raw JSON body can hold a secret that would be copied into examples.
      const { text, removed } = redactBodySecrets(value.raw, placeholder)
      value.raw = text
      for (const { name, value: literal } of removed) {
        if (literal.length >= 8) secrets.set(literal, placeholder(name))
        note(
          'POSTMAN_CREDENTIAL_REDACTED',
          `The \`${name}\` member of the JSON request body carries a credential. Its value was replaced with \`${placeholder(name)}\` in every output; supply the value at runtime.`,
          `${pointer}/raw`,
          false,
        )
      }
    }
    // A saved response can return a secret that would be copied into examples.
    for (const found of redactSavedResponse(value, pointer, placeholder)) {
      if (found.scrub) secrets.set(...found.scrub)
      note('POSTMAN_CREDENTIAL_REDACTED', found.message, found.pointer, false)
    }
    if ('src' in value) {
      note(
        'POSTMAN_LOCAL_FILE_DROPPED',
        'Referenced files are not read or included; supply file data at runtime.',
        `${pointer}/src`,
      )
      delete value.src
    }
    for (const [key, child] of Object.entries(value)) {
      const location = `${pointer}/${pointerToken(key)}`
      if (Array.isArray(child)) {
        value[key] = child.filter((entry, index) => {
          if (
            ['header', 'query', 'urlencoded', 'formdata', 'variable'].includes(
              key,
            ) &&
            isRecord(entry) &&
            entry.disabled === true
          ) {
            note(
              'POSTMAN_DISABLED_FIELD_DROPPED',
              'Disabled fields are excluded from the active contract.',
              `${location}/${index}`,
            )
            return false
          }
          visit(entry, `${location}/${index}`)
          return true
        })
      } else if (isRecord(child)) visit(child, location)
      else if (
        typeof child === 'string' &&
        /\{\{\$|\{\{[^{}]+\}\}/.test(child) &&
        !child.includes('{{SPECEMIT_')
      ) {
        /**
         * Unresolved for postman conversion.
         */
        const unresolved = [...child.matchAll(/\{\{([^{}]+)\}\}/g)].some(
          (match) => !variables.has(match[1]!),
        )
        if (unresolved)
          note(
            'POSTMAN_UNRESOLVED_VARIABLE',
            'An unresolved or dynamic variable requires a runtime value.',
            location,
            false,
          )
      }
    }
  }
  visit(collection, '')

  /**
   * Normalize requests according to the postman conversion contract.
   * @param items - Input collection whose members are selected or transformed by this helper.
   * @param pointer - JSON Pointer identifying the relevant source location.
   * @returns Completion after the synchronous state change or validation.
   */
  const normalizeRequests = (items: unknown, pointer = ''): void => {
    if (!Array.isArray(items)) return
    for (const [index, raw] of items.entries()) {
      const item = record(raw)
      const location = `${pointer}/item/${index}`
      normalizeRequests(item.item, location)
      const request = record(item.request)
      normalizeJsonRequestBody(request, `${location}/request`, note)
      markJsonRawBody(request)
      const url = record(request.url)
      // openapi-to-postman omits `raw`; Scalar reads it instead of URL segments.
      if (!url.raw && url.host) {
        const host = Array.isArray(url.host)
          ? url.host.join('.')
          : String(url.host)
        const path = Array.isArray(url.path)
          ? url.path.join('/')
          : String(url.path ?? '')
        url.raw = `${url.protocol ? `${url.protocol}://` : ''}${host}${url.port ? `:${url.port}` : ''}/${path}`
      }
    }
  }
  normalizeRequests(collection.item)
  // Credentials can also occur in saved responses and examples. Redact every copy.
  /**
   * Scrub for postman conversion.
   * @param value - Value examined or transformed by the declared operation.
   * @returns The `unknown` result.
   */
  const scrub = (value: unknown): unknown => {
    if (typeof value === 'string') {
      for (const [secret, replacement] of secrets)
        if (secret) value = (value as string).replaceAll(secret, replacement)
      return value
    }
    if (Array.isArray(value)) return value.map(scrub)
    if (isRecord(value))
      return Object.fromEntries(
        Object.entries(value).map(([key, child]) => [key, scrub(child)]),
      )
    return value
  }
  return {
    collection: record(scrub(collection)),
    diagnostics,
    origins: collectionRequests(source),
    credentials,
  }
}

/**
 * Infer an OpenAPI contract from sanitized Postman requests and repair converter example boundaries.
 * @param source - Source data or source identity consumed by this operation.
 * @returns The `{ document: JsonObject; diagnostics: ArtifactDiagnostic[]; origins: { pointer: string; method: string; path: string; }[]; }` result.
 */
export const importPostmanDocument = (
  source: JsonObject,
): {
  /**
   * Document retained by the postman conversion contract.
   */
  document: JsonObject

  /**
   * Ordered contract diagnostics with stable codes, severity and source attribution.
   */
  diagnostics: ArtifactDiagnostic[]

  /**
   * Origins retained by the postman conversion contract.
   */
  origins: {
    /**
     * Pointer retained by the postman conversion contract.
     */
    pointer: string

    /**
     * Method retained by the postman conversion contract.
     */
    method: string

    /**
     * Path retained by the postman conversion contract.
     */
    path: string
  }[]
} => {
  const prepared = preparePostmanImport(source)
  let document: JsonObject
  try {
    document = record(
      convert(stableJson(prepared.collection), { mergeOperation: true }),
    )
  } catch {
    throw workflowFailure(
      'POSTMAN_IMPORT_FAILED',
      'postman-import',
      'Collection requests could not be represented as an OpenAPI contract.',
    )
  }
  const diagnostics = [
    ...prepared.diagnostics,
    {
      code: 'POSTMAN_CONTRACT_INFERRED',
      severity: 'warning' as const,
      phase: 'postman-import',
      message:
        'Schemas are inferred from requests and saved responses; examples are not a complete contract.',
      inferred: true,
    },
  ]
  const origins: {
    /**
     * Pointer retained by the postman conversion contract.
     */
    pointer: string

    /**
     * Method retained by the postman conversion contract.
     */
    method: string

    /**
     * Path retained by the postman conversion contract.
     */
    path: string
  }[] = []
  for (const origin of prepared.origins) {
    let item = prepared.collection
    for (const index of origin.indexPath)
      item = record((Array.isArray(item.item) ? item.item : [])[index])
    const request = record(item.request)
    const url =
      typeof request.url === 'string'
        ? request.url
        : String(record(request.url).raw ?? '')
    const normalizedPath = normalizePath(extractPathFromUrl(url))
    origins.push({
      pointer: origin.pointer,
      method: String(request.method).toUpperCase(),
      path: normalizedPath,
    })
  }
  // Scalar 0.7.18 emits raw saved response values as Example Objects and infers
  // their schema from the serialized body string. Repair this documented adapter
  // boundary using the parsed examples, then run the full OpenAPI validator.
  for (const [path, pathItem] of Object.entries(record(document.paths)))
    for (const [method, operation] of Object.entries(record(pathItem))) {
      if (!isRecord(operation)) continue
      normalizeRequestExamples(operation)
      inferRequestBodySchema(operation)
      // Scalar's mergeOperations creates {} when neither request has saved
      // responses. OpenAPI requires a response entry, without inventing a status/body.
      if (!Object.keys(record(operation.responses)).length) {
        operation.responses = {
          default: {
            description:
              'No response contract was provided because this Postman request has no saved responses.',
          },
        }
        diagnostics.push({
          code: 'POSTMAN_RESPONSES_MISSING',
          phase: 'postman-import',
          severity: 'warning',
          message:
            'This request has no saved Postman responses, so response status codes and payloads cannot be inferred.',
          pointer: origins.find(
            (origin) =>
              origin.path === path &&
              origin.method.toLowerCase() === method.toLowerCase(),
          )?.pointer,
          inferred: true,
        })
      }
      for (const response of Object.values(record(operation.responses)))
        for (const [mediaType, content] of Object.entries(
          record(record(response).content),
        )) {
          const media = record(content)
          const examples = record(media.examples)
          const values = Object.values(examples)
          media.examples = Object.fromEntries(
            Object.entries(examples).map(([name, value]) => [name, { value }]),
          )
          if (
            values.length &&
            (mediaType === 'application/json' || mediaType.endsWith('+json'))
          )
            media.schema = inferExamples(values)
        }
    }
  repairApiKeyScheme(document, prepared.collection, diagnostics)
  applyRequestCredentials(document, prepared.credentials, origins)
  // Requests have no operationId; name each operation from its request name
  // where that is unique, and from method and path where requests with
  // different names were merged into it.
  const merged = findMergedOperations(
    prepared.collection,
    prepared.origins,
    origins,
  )
  assignPostmanOperationIds(
    document,
    new Set(applyMergedRequests(document, merged)),
  )
  diagnostics.push(...mergedRequestDiagnostics(document, merged))
  // Keep upstream folder/example extensions, but never embed scripts or source credentials.
  return { document, diagnostics, origins }
}

/**
 * Infer examples for postman conversion.
 * @param values - Input values from which the helper constructs its result.
 * @returns The `JsonObject` result.
 */
const inferExamples = (values: readonly unknown[]): JsonObject => {
  const schemas = new Map<string, JsonObject>()
  for (const value of values) {
    const schema: JsonObject =
      value === null
        ? { type: 'null' }
        : Array.isArray(value)
          ? { type: 'array', items: inferExamples(value) }
          : isRecord(value)
            ? {
                type: 'object',
                properties: Object.fromEntries(
                  Object.entries(value).map(([key, child]) => [
                    key,
                    inferExamples([child]),
                  ]),
                ),
              }
            : {
                type:
                  typeof value === 'number' && Number.isInteger(value)
                    ? 'integer'
                    : typeof value,
              }
    schemas.set(stableJson(schema), schema)
  }
  return schemas.size > 1
    ? { anyOf: [...schemas.values()] }
    : [...schemas.values()][0] ?? {}
}
