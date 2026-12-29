import type {
  McpRuntimeOptions,
  McpRuntimeServiceShape,
  ParameterValues,
} from './mcp-runtime.types'
export type { McpRuntimeOptions } from './mcp-runtime.types'
import * as Context from 'effect/Context'
import * as Data from 'effect/Data'
import * as Effect from 'effect/Effect'
import * as Layer from 'effect/Layer'
import { observeOperation } from '@specemit/sdk-generator-shared/observability'
import {
  mcpRuntimeDefinitionSchema,
  mcpRuntimeOperationSchema,
} from '@specemit/sdk-generator-shared/generator/artifact-workflows/mcp-runtime.schemas'
import type {
  McpRuntimeDefinition,
  McpRuntimeOperation,
} from '@specemit/sdk-generator-shared/generator/artifact-workflows/mcp-runtime.types'
export {
  mcpRuntimeDefinitionSchema,
  mcpRuntimeOperationSchema,
} from '@specemit/sdk-generator-shared/generator/artifact-workflows/mcp-runtime.schemas'
export type {
  McpRuntimeDefinition,
  McpRuntimeOperation,
} from '@specemit/sdk-generator-shared/generator/artifact-workflows/mcp-runtime.types'
import {
  McpServer,
  createMcpHandler,
  fromJsonSchema,
} from '@modelcontextprotocol/server'
import { z } from 'zod'
import { toIdentifier } from '@specemit/sdk-generator-shared/generator/generate/oopUtils'
import { formFieldPairs, multipartItems } from './mcp-form-fields'
import type { FormBodyEncoding, FormFields } from './mcp-form-fields.types'

/**
 * Json object used by MCP generation and execution.
 */
const jsonObject = z.record(z.string(), z.unknown())

/**
 * Translate OpenAPI nullable markers into JSON Schema null unions recursively.
 * @param value - Schema, nested array or leaf value to normalize.
 * @returns A copied schema tree with nullable removed, or the unchanged scalar value.
 */
const normalizeNullableSchema = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map(normalizeNullableSchema)
  if (!value || typeof value !== 'object') return value

  /**
   * Schema for MCP generation and execution.
   */
  const schema = Object.fromEntries(
    Object.entries(value).map(([key, child]) => [
      key,
      normalizeNullableSchema(child),
    ]),
  ) as Record<string, unknown>
  if (schema.nullable !== true) return schema
  delete schema.nullable
  if (Array.isArray(schema.type))
    return {
      ...schema,
      type: [...new Set([...schema.type, 'null'])],
    }
  if (typeof schema.type === 'string')
    return { ...schema, type: [schema.type, 'null'] }
  return { anyOf: [schema, { type: 'null' }] }
}

// Only errors we construct may cross the tool boundary; fetch/parser errors can contain secrets.
/**
 * Runtime domain representation for MCP generation and execution.
 */
class McpRequestError extends Data.TaggedError('McpRequestError')<{
  /**
   * Message retained by the MCP generation and execution contract.
   */
  readonly message: string
}> {}

/** Typed internal request failure; raw causes are exposed only at the existing Promise boundary. */
export class McpOperationError extends Data.TaggedError('McpOperationError')<{
  /**
   * Cause retained by the MCP generation and execution contract.
   */
  readonly cause: unknown
}> {}

/**
 * Wrap an upstream result in matching MCP text and structured payloads.
 * @param data - Decoded API response; absent values become null.
 * @returns A tool success envelope whose text serializes its structuredContent.
 */
const toolSuccess = (data: unknown) => {
  const structuredContent = { data: data ?? null }
  return {
    content: [
      {
        type: 'text' as const,
        text: JSON.stringify(structuredContent, null, 2),
      },
    ],
    structuredContent,
  }
}

/**
 * Translate recognized failures into safe MCP error codes without exposing raw causes.
 * @param cause - Request, parse, cancellation or unknown failure from operation execution.
 * @returns An isError tool envelope containing a stable code and sanitized message.
 */
const toolFailure = (cause: unknown) => {
  const error =
    cause instanceof McpRequestError
      ? { code: 'UPSTREAM_HTTP_ERROR', message: cause.message }
      : cause instanceof SyntaxError || cause instanceof z.ZodError
        ? {
            code: 'API_RESPONSE_INVALID',
            message: 'The upstream API response did not match its contract.',
          }
        : cause instanceof DOMException && cause.name === 'TimeoutError'
          ? {
              code: 'REQUEST_TIMED_OUT',
              message: 'The upstream API request timed out.',
            }
          : cause instanceof DOMException && cause.name === 'AbortError'
            ? {
                code: 'REQUEST_CANCELLED',
                message: 'The upstream API request was cancelled.',
              }
            : {
                code: 'REQUEST_FAILED',
                message: 'The upstream API request failed.',
              }
  return {
    isError: true,
    content: [
      {
        type: 'text' as const,
        text: JSON.stringify({ error }, null, 2),
      },
    ],
  }
}

/**
 * Narrow tool input to an object containing named parameter values.
 * @param value - Potential argument record from an external tool callback.
 * @returns The same non-array object, or an empty record for other values.
 */
const object = (value: unknown): ParameterValues =>
  value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as ParameterValues)
    : {}

/**
 * Serialize a scalar parameter using JavaScript string conversion.
 * @param value - Parameter leaf, including null.
 * @returns The literal null string for null, otherwise String(value).
 */
const text = (value: unknown): string =>
  value === null ? 'null' : String(value)

/**
 * Percent-encode a parameter with the additional RFC 3986 reserved characters escaped.
 * @param value - Parameter leaf serialized before encoding.
 * @returns The encoded component with uppercase additional escape sequences.
 */
const encode = (value: unknown): string =>
  encodeURIComponent(text(value)).replace(
    /[!'()*]/g,
    (character) => '%' + character.charCodeAt(0).toString(16).toUpperCase(),
  )

/**
 * Serialize an OpenAPI path parameter in simple, label or matrix style.
 * @param name - Original parameter name, used by matrix-style serialization.
 * @param value - Scalar, array or object parameter value.
 * @param style - OpenAPI serialization style; defaults to simple.
 * @param explode - Expand array/object members individually; defaults to false.
 * @returns An encoded replacement for one path placeholder.
 */
const serializePath = (
  name: string,
  value: unknown,
  style = 'simple',
  explode = false,
): string => {
  const array = Array.isArray(value)
  const record = !array && value !== null && typeof value === 'object'
  const entries = record ? Object.entries(object(value)) : []
  if (style === 'matrix') {
    if (array)
      return explode
        ? value.map((item) => `;${encode(name)}=${encode(item)}`).join('')
        : `;${encode(name)}=${value.map(encode).join(',')}`
    if (record)
      return explode
        ? entries
            .map(([key, item]) => `;${encode(key)}=${encode(item)}`)
            .join('')
        : `;${encode(name)}=${entries.flatMap(([key, item]) => [encode(key), encode(item)]).join(',')}`
    return `;${encode(name)}=${encode(value)}`
  }
  const separator = style === 'label' && explode ? '.' : ','
  const serialized = array
    ? value.map(encode).join(separator)
    : record
      ? entries
          .map(([key, item]) =>
            explode
              ? `${encode(key)}=${encode(item)}`
              : `${encode(key)},${encode(item)}`,
          )
          .join(separator)
      : encode(value)
  return `${style === 'label' ? '.' : ''}${serialized}`
}

/**
 * Expand an OpenAPI query value into ordered name/value pairs before URL encoding.
 * @param name - Original query parameter name.
 * @param value - Scalar, array or object parameter value.
 * @param style - form, deepObject, spaceDelimited or pipeDelimited; defaults to form.
 * @param explode - Repeat members instead of joining them; defaults to true for form.
 * @returns Ordered unencoded pairs for URLSearchParams or cookie serialization.
 */
const queryPairs = (
  name: string,
  value: unknown,
  style = 'form',
  explode = style === 'form',
): [string, string][] => {
  if (Array.isArray(value))
    return explode
      ? value.map((item) => [name, text(item)])
      : [
          [
            name,
            value
              .map(text)
              .join(
                style === 'spaceDelimited'
                  ? ' '
                  : style === 'pipeDelimited'
                    ? '|'
                    : ',',
              ),
          ],
        ]
  if (value !== null && typeof value === 'object') {
    const entries = Object.entries(object(value))
    if (style === 'deepObject')
      return entries.map(([key, item]) => [`${name}[${key}]`, text(item)])
    return explode
      ? entries.map(([key, item]) => [key, text(item)])
      : [[name, entries.flatMap(([key, item]) => [key, text(item)]).join(',')]]
  }
  return [[name, text(value)]]
}

/**
 * Resolve the configured API base URL and substitute declared server variables.
 * @param definition - Runtime configuration, fixed base URL and variable environment mapping.
 * @param operation - Selected operation with its ordered servers.
 * @param env - Caller-selected server variable values and SPECEMIT_API_BASE_URL override.
 * @returns An HTTP(S) URL without credentials, query or fragment.
 * @throws An Error for missing/invalid variables or unsafe URL components, or TypeError for a malformed URL.
 */
const serverUrl = (
  definition: McpRuntimeDefinition,
  operation: McpRuntimeOperation,
  env: Record<string, string | undefined>,
): URL => {
  const server = operation.servers[0]
  let base = definition.fixedBaseUrl ?? env.SPECEMIT_API_BASE_URL ?? server?.url
  if (!base) throw new Error('Set SPECEMIT_API_BASE_URL.')
  base = base.replace(/\{([^{}]+)\}/g, (_match, name: string) => {
    const variable = server?.variables?.[name]
    const value =
      env[definition.serverEnvironment[`${server?.url}:${name}`] ?? ''] ??
      variable?.default
    if (
      value === undefined ||
      (variable?.enum && !variable.enum.includes(value))
    )
      throw new Error('Missing or invalid server variable.')
    return value
  })
  const url = new URL(base)
  if (
    !['https:', 'http:'].includes(url.protocol) ||
    url.username ||
    url.password ||
    url.search ||
    url.hash
  )
    throw new Error('Invalid API server URL.')
  return url
}

/**
 * Apply the first security alternative whose declared credentials are available.
 * @param definition - Authentication scheme definitions and environment names.
 * @param operation - Ordered OpenAPI security alternatives; each alternative requires all its schemes.
 * @param env - Credential values supplied by the caller's environment.
 * @param headers - Request headers mutated for header API keys, basic or bearer credentials.
 * @param query - Request query mutated for query API keys.
 * @returns Completion after applying one alternative, or no change when none is available.
 */
const applyAuthentication = (
  definition: McpRuntimeDefinition,
  operation: McpRuntimeOperation,
  env: Record<string, string | undefined>,
  headers: Headers,
  query: URLSearchParams,
) => {
  for (const requirement of operation.security) {
    /**
     * Schemes for MCP generation and execution.
     */
    const schemes = Object.keys(requirement).map((name) =>
      definition.authentication.find((item) => item.scheme === name),
    )
    if (
      schemes.some(
        (scheme) => !scheme || scheme.environment.some((name) => !env[name]),
      )
    )
      continue
    for (const scheme of schemes) {
      if (!scheme) throw new Error('Unknown authentication scheme.')

      /**
       * Values for MCP generation and execution.
       */
      const values = scheme.environment.map((name) => env[name]!)
      if (scheme.type === 'apiKey') {
        if (scheme.location === 'query') query.set(scheme.name!, values[0]!)
        else headers.set(scheme.name!, values[0]!)
      } else if (scheme.type === 'basic')
        headers.set(
          'Authorization',
          `Basic ${Buffer.from(`${values[0]}:${values[1]}`).toString('base64')}`,
        )
      else headers.set('Authorization', `Bearer ${values[0]}`)
    }
    return
  }
}

/**
 * Decode a bounded base64 inline file without reading the host filesystem.
 * @param value - Object with base64 and optional contentType fields.
 * @returns A Blob, or undefined when the value has no base64 field.
 * @throws An Error when base64 encoding is invalid or its encoded text exceeds 8 MiB.
 */
const inlineFile = (value: unknown): Blob | undefined => {
  const file = object(value)
  if (typeof file.base64 !== 'string') return undefined
  if (
    file.base64.length > 8 * 1024 * 1024 ||
    !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(
      file.base64,
    )
  )
    throw new Error('Invalid or oversized inline file.')
  return new Blob([Buffer.from(file.base64, 'base64')], {
    type:
      typeof file.contentType === 'string'
        ? file.contentType
        : 'application/octet-stream',
  })
}

/**
 * Serialize a request body according to its selected OpenAPI media type.
 * @param media - Selected media type; controls JSON, form, text or binary encoding.
 * @param value - Tool body argument; undefined suppresses the request body.
 * @param headers - Mutable request headers; multipart removes Content-Type so fetch supplies its boundary.
 * @param binaryFields - Multipart property names decoded as inline file objects.
 * @param encoding - Declared `style` and `explode` of form-urlencoded fields, by field name.
 * @returns A serialized fetch body, or undefined when absent.
 * @throws An Error for invalid binary bodies; JSON serialization can throw for unsupported values.
 */
const requestBody = (
  media: string | undefined,
  value: unknown,
  headers: Headers,
  binaryFields: readonly string[] = [],
  encoding: FormBodyEncoding = {},
): BodyInit | undefined => {
  if (value === undefined) return undefined
  // Invariant: the tool's input schema validated the body as JSON before the
  // call reached the runtime, so the members of a form body are JSON values.
  const fields = object(value) as FormFields
  if (media === 'multipart/form-data') {
    const form = new FormData()
    for (const [key, raw] of Object.entries(fields))
      for (const item of multipartItems(raw)) {
        const file = binaryFields.includes(key) ? inlineFile(item) : undefined
        if (file)
          form.append(
            key,
            file,
            typeof object(item).filename === 'string'
              ? String(object(item).filename)
              : 'upload.bin',
          )
        else if (typeof item === 'object' && item !== null)
          form.append(
            key,
            new Blob([JSON.stringify(item)], { type: 'application/json' }),
          )
        else form.append(key, text(item))
      }
    headers.delete('Content-Type')
    return form
  }
  if (media) headers.set('Content-Type', media)
  if (media === 'application/x-www-form-urlencoded')
    return new URLSearchParams(
      Object.entries(fields).flatMap(([key, item]) =>
        formFieldPairs(
          key,
          item,
          Object.hasOwn(encoding, key) ? encoding[key] : undefined,
        ),
      ),
    )
  if (media === 'application/octet-stream') {
    const file = inlineFile(value)
    if (!file) throw new Error('Binary bodies require inline file data.')
    return file
  }
  if (media === 'text/plain') return text(value)
  return JSON.stringify(value)
}

/**
 * Build a bounded authenticated request from the selected operation and tool arguments.
 * @param definition - Runtime contract containing the API configuration and timeout in milliseconds.
 * @param operation - Validated OpenAPI operation selected by the registered tool.
 * @param args - Tool argument record, with identifiers produced by the generator and optional body.
 * @param runtime - Environment overrides used for server variables and authentication.
 * @returns URL, method, headers and optional serialized body, retaining declared parameter serialization.
 * @throws An Error for missing path values, dot segments, oversized bodies or invalid authentication/server configuration.
 */
const prepareOperationRequest = (
  definition: McpRuntimeDefinition,
  operation: McpRuntimeOperation,
  args: ParameterValues,
  runtime: McpRuntimeOptions = {},
) => {
  const env = runtime.env ?? process.env
  const base = serverUrl(definition, operation, env)
  let pathname = operation.path
  const query = new URLSearchParams()
  const headers = new Headers()
  const cookies: string[] = []

  /**
   * Effective auth for MCP generation and execution.
   */
  const effectiveAuth = definition.authentication.filter((auth) =>
    operation.security.some((requirement) =>
      Object.hasOwn(requirement, auth.scheme),
    ),
  )
  for (const parameter of operation.parameters) {
    const value =
      args[parameter.inputName ?? toIdentifier(parameter.name, 'parameter')]
    if (value === undefined) continue
    const protectedHeader =
      [
        'authorization',
        'proxy-authorization',
        'host',
        'content-length',
        'cookie',
      ].includes(parameter.name.toLowerCase()) ||
      effectiveAuth.some(
        (auth) =>
          auth.location === 'header' &&
          auth.name?.toLowerCase() === parameter.name.toLowerCase(),
      )

    /**
     * Protected query for MCP generation and execution.
     */
    const protectedQuery = effectiveAuth.some(
      (auth) => auth.location === 'query' && auth.name === parameter.name,
    )
    if (parameter.in === 'path')
      pathname = pathname.replaceAll(
        `{${parameter.name}}`,
        serializePath(
          parameter.name,
          value,
          parameter.style,
          parameter.explode,
        ),
      )
    else if (parameter.in === 'query' && !protectedQuery)
      queryPairs(
        parameter.name,
        value,
        parameter.style,
        parameter.explode,
      ).forEach(([key, item]) => query.append(key, item))
    else if (parameter.in === 'header' && !protectedHeader)
      headers.set(
        parameter.name,
        Array.isArray(value)
          ? value.map(text).join(',')
          : typeof value === 'object' && value !== null
            ? Object.entries(object(value))
                .map(([key, item]) =>
                  parameter.explode
                    ? `${key}=${text(item)}`
                    : `${key},${text(item)}`,
                )
                .join(',')
            : text(value),
      )
    else if (parameter.in === 'cookie')
      cookies.push(
        ...queryPairs(parameter.name, value, 'form', parameter.explode).map(
          ([key, item]) => `${encode(key)}=${encode(item)}`,
        ),
      )
  }
  if (
    pathname
      .split('/')
      .some((part) => ['.', '..'].includes(decodeURIComponent(part)))
  )
    throw new Error('Dot path segments are not supported.')
  if (/\{[^{}]+\}/.test(pathname)) throw new Error('Missing path parameter.')
  if (cookies.length) headers.set('Cookie', cookies.join('; '))
  if (operation.responseMediaTypes?.length)
    headers.set('Accept', operation.responseMediaTypes.join(', '))
  applyAuthentication(definition, operation, env, headers, query)
  const url = new URL(
    base.toString().replace(/\/$/, '') + '/' + pathname.replace(/^\//, ''),
  )
  url.search = query.toString()
  const body = requestBody(
    operation.bodyMediaType,
    args.body,
    headers,
    operation.binaryFields,
    operation.bodyEncoding,
  )
  let bodyBytes = 0
  if (body instanceof FormData)
    for (const [key, value] of body.entries())
      bodyBytes +=
        Buffer.byteLength(key) +
        (typeof value === 'string'
          ? Buffer.byteLength(value)
          : (value as unknown as Blob).size) +
        256
  else if (body instanceof Blob) bodyBytes = body.size
  else if (body !== undefined) bodyBytes = Buffer.byteLength(String(body))
  if (bodyBytes > 10 * 1024 * 1024)
    throw new Error('Request body exceeds 10 MiB.')
  return {
    url,
    method: operation.method,
    headers,
    ...(body === undefined ? {} : { body }),
  }
}

/**
 * Execute HTTP work with scoped response readers and an Effect-owned deadline.
 * @param definition - Runtime API configuration and timeout in milliseconds.
 * @param operation - Validated OpenAPI operation selected by the registered tool.
 * @param args - Tool arguments with generated parameter identifiers and optional body.
 * @param signal - Cancellation signal propagated to capable external operations.
 * @param runtime - Optional environment and fetch substitutions; otherwise uses process.env and global fetch.
 * @returns Lazy decoded JSON, response text or null; request, response and deadline failures use McpOperationError.
 * @remarks The caller owns execution and interruption. Combined abort signals reach fetch; scoped readers and response bodies close before completion. Both request and response payloads are bounded to 10 MiB.
 */
export const executeMcpOperationEffect = Effect.fn('mcp.runtime.execute')(
  function* (
    definition: McpRuntimeDefinition,
    operation: McpRuntimeOperation,
    args: ParameterValues,
    signal: AbortSignal | undefined,
    runtime: McpRuntimeOptions = {},
  ): Effect.fn.Return<unknown, McpOperationError> {
    const request = yield* Effect.try({
      /**
       * Run the boundary operation so the owning Effect can translate its exception or rejection.
       * @returns The `{ body?: BodyInit | undefined; url: URL; method: string; headers: Headers; }` result.
       */
      try: () => prepareOperationRequest(definition, operation, args, runtime),

      /**
       * Translate the external failure into the owning domain’s typed error while retaining its cause.
       * @param cause - Original failure value retained for typed recovery and diagnostics.
       * @returns The `McpOperationError` result.
       */
      catch: (cause) => new McpOperationError({ cause }),
    })
    return yield* Effect.scoped(
      Effect.gen(function* () {
        const response = yield* Effect.acquireRelease(
          Effect.tryPromise({
            /**
             * Run the boundary operation so the owning Effect can translate its exception or rejection.
             * @param fiberSignal - Effect interruption signal forwarded to a cancellation-capable API.
             * @returns A Promise resolving to `Response`; rejections retain the boundary's error translation.
             */
            try: (fiberSignal) =>
              (runtime.fetch ?? globalThis.fetch)(request.url, {
                ...request,
                signal: signal
                  ? AbortSignal.any([fiberSignal, signal])
                  : fiberSignal,
                redirect: 'manual',
              }),
            /**
             * Translate the external failure into the owning domain’s typed error while retaining its cause.
             * @param cause - Original failure value retained for typed recovery and diagnostics.
             * @returns The `McpOperationError` result.
             */
            catch: (cause) => new McpOperationError({ cause }),
          }),
          (response) =>
            Effect.promise(
              () =>
                response.body?.cancel().catch(() => undefined) ??
                Promise.resolve(),
            ),
          // Fetch owns its partial network acquisition and accepts AbortSignal.
          // Masking the wait for headers would prevent deadlines and owner shutdown from aborting it.
          { interruptible: true },
        )
        if (response.status >= 300)
          return yield* Effect.fail(
            new McpOperationError({
              cause: new McpRequestError({
                message: `Upstream HTTP ${response.status}.`,
              }),
            }),
          )
        if ([204, 205].includes(response.status) || operation.method === 'HEAD')
          return null
        const reader = yield* Effect.acquireRelease(
          Effect.sync(() => response.body?.getReader()),
          (reader) =>
            Effect.promise(async () => {
              try {
                await reader?.cancel()
              } finally {
                reader?.releaseLock()
              }
            }),
        )
        const chunks: Uint8Array[] = []
        let size = 0
        while (reader) {
          const chunk = yield* Effect.tryPromise({
            /**
             * Run the boundary operation so the owning Effect can translate its exception or rejection.
             * @returns A Promise resolving to `ReadableStreamReadResult<Uint8Array>`; rejections retain the boundary's error translation.
             */
            try: () => reader.read(),

            /**
             * Translate the external failure into the owning domain’s typed error while retaining its cause.
             * @param cause - Original failure value retained for typed recovery and diagnostics.
             * @returns The `McpOperationError` result.
             */
            catch: (cause) => new McpOperationError({ cause }),
          })
          if (chunk.done) break
          size += chunk.value.byteLength
          if (size > 10 * 1024 * 1024)
            return yield* Effect.fail(
              new McpOperationError({
                cause: new Error('Upstream response exceeds 10 MiB.'),
              }),
            )
          chunks.push(chunk.value)
        }
        const content = Buffer.concat(chunks).toString('utf8')
        return yield* Effect.try({
          /**
           * Run the boundary operation so the owning Effect can translate its exception or rejection.
           * @returns An unknown JSON value validated or formatted at the public protocol boundary.
           */
          try: () =>
            !content
              ? null
              : (response.headers.get('content-type') ?? '').includes('json')
                ? JSON.parse(content)
                : content,

          /**
           * Translate the external failure into the owning domain’s typed error while retaining its cause.
           * @param cause - Original failure value retained for typed recovery and diagnostics.
           * @returns The `McpOperationError` result.
           */
          catch: (cause) => new McpOperationError({ cause }),
        })
      }),
    ).pipe(
      Effect.timeoutOrElse({
        duration: definition.timeoutMs,

        /**
         * Produce the domain failure associated with an elapsed operation deadline.
         * @returns A lazy `Effect.Effect<never, McpOperationError, never>`; execution and interruption belong to the caller's runtime.
         */
        orElse: () =>
          Effect.fail(
            new McpOperationError({
              cause: new DOMException(
                'The upstream API request timed out.',
                'TimeoutError',
              ),
            }),
          ),
      }),
    )
  },
  (program) => observeOperation('mcp.runtime.execute', program),
)

/** Cohesive runtime capability with live and test-compatible HTTP execution.
 * @see [Typechecked composition and test-Layer examples](../../../../sdk-generator/examples/composition.ts)
 */
export class McpRuntimeService extends Context.Service<
  McpRuntimeService,
  McpRuntimeServiceShape
>()('@specemit/McpRuntimeService') {
  /**
   * Provide the live domain contract; compose this Layer once per owning invocation.
   */
  static readonly layer = Layer.effect(
    this,
    Effect.sync(() =>
      McpRuntimeService.of({ execute: executeMcpOperationEffect }),
    ),
  )
}

/**
 * Preserve the public Promise failure taxonomy while finalizing readers before completion.
 * @param args - Arguments forwarded in their declared order.
 * @returns A Promise resolving to `unknown`; rejections retain the boundary's error translation.
 */
export const executeMcpOperation = (
  ...args: Parameters<typeof executeMcpOperationEffect>
): Promise<unknown> =>
  Effect.runPromise(
    Effect.gen(function* () {
      const service = yield* McpRuntimeService
      return yield* service.execute(...args)
    }).pipe(
      Effect.mapError((error) => error.cause),
      Effect.provide(McpRuntimeService.layer),
    ),
  )

/**
 * Register validated generated tools on a fresh MCP server.
 * @param input - Runtime definition validated by the public Zod contract.
 * @param runtime - Optional environment and fetch substitutions for tool calls.
 * @returns A server whose tool callbacks execute scoped Effects; the caller owns server/transport closure.
 * @throws ZodError for an invalid definition, or an MCP registration error for incompatible tool schemas.
 */
export const createRuntimeMcpServer = (
  input: McpRuntimeDefinition,
  runtime: McpRuntimeOptions = {},
) => {
  const definition = mcpRuntimeDefinitionSchema.parse(input)
  const components = normalizeNullableSchema(definition.components)
  const server = new McpServer({ name: definition.name, version: '1.0.0' })
  for (const tool of definition.tools) {
    const inputSchema = normalizeNullableSchema(tool.inputSchema) as Record<
      string,
      unknown
    >
    const outputSchema = normalizeNullableSchema(tool.outputSchema) as Record<
      string,
      unknown
    >
    server.registerTool(
      tool.name,
      {
        description: tool.description,
        inputSchema: fromJsonSchema({
          ...inputSchema,
          components,
        } as Parameters<typeof fromJsonSchema>[0]),
        outputSchema: fromJsonSchema({
          ...outputSchema,
          components,
        } as Parameters<typeof fromJsonSchema>[0]),
        annotations: tool.annotations,
      },
      async (args, context) => {
        try {
          const data = await executeMcpOperation(
            definition,
            tool.operation,
            object(args),
            context.mcpReq.signal,
            runtime,
          )
          return toolSuccess(data)
        } catch (error) {
          return toolFailure(error)
        }
      },
    )
  }
  return server
}

/**
 * Lazily own the MCP transport handler until every request outcome has finalized.
 * @param request - Incoming MCP HTTP request with its framework cancellation signal.
 * @param definition - Runtime definition used to register the request's server tools.
 * @param runtime - Environment and fetch substitutions used by registered tool operations.
 * @param parsedBody - Optional body already decoded by the framework.
 * @returns A lazy HTTP response, or McpOperationError after handler closure.
 * @remarks The scope closes the handler on success, failure and interruption. Fiber cancellation and request cancellation reach the handler through the copied Request.
 */
export const handleRuntimeMcpRequestEffect = Effect.fn('mcp.runtime.handle')(
  (
    request: Request,
    definition: McpRuntimeDefinition,
    runtime: McpRuntimeOptions,
    parsedBody?: unknown,
  ) =>
    Effect.scoped(
      Effect.gen(function* () {
        const handler = yield* Effect.acquireRelease(
          Effect.try({
            /**
             * Run the boundary operation so the owning Effect can translate its exception or rejection.
             * @returns The `i` result.
             */
            try: () =>
              createMcpHandler(() =>
                createRuntimeMcpServer(definition, runtime),
              ),

            /**
             * Translate the external failure into the owning domain’s typed error while retaining its cause.
             * @param cause - Original failure value retained for typed recovery and diagnostics.
             * @returns The `McpOperationError` result.
             */
            catch: (cause) => new McpOperationError({ cause }),
          }),
          (handler) => Effect.promise(() => handler.close()),
        )
        return yield* Effect.tryPromise({
          /**
           * Run the boundary operation so the owning Effect can translate its exception or rejection.
           * @param fiberSignal - Effect interruption signal forwarded to a cancellation-capable API.
           * @returns A Promise resolving to `Response`; rejections retain the boundary's error translation.
           */
          try: (fiberSignal) =>
            handler.fetch(
              new Request(request, {
                signal: AbortSignal.any([request.signal, fiberSignal]),
              }),
              { parsedBody },
            ),

          /**
           * Translate the external failure into the owning domain’s typed error while retaining its cause.
           * @param cause - Original failure value retained for typed recovery and diagnostics.
           * @returns The `McpOperationError` result.
           */
          catch: (cause) => new McpOperationError({ cause }),
        })
      }),
    ),
  (program) => observeOperation('mcp.runtime.handle', program),
)

/**
 * Framework Promise adapter; handler closure completes before the response is returned.
 * @param args - Arguments forwarded in their declared order.
 * @returns A Promise resolving to `Response`; rejections retain the boundary's error translation.
 */
export const handleRuntimeMcpRequest = (
  ...args: Parameters<typeof handleRuntimeMcpRequestEffect>
) =>
  Effect.runPromise(
    handleRuntimeMcpRequestEffect(...args).pipe(
      Effect.mapError((error) => error.cause),
    ),
  )

/**
 * List the environment variable names needed to configure the generated MCP runtime.
 * @param definition - Server-variable mappings and authentication declarations.
 * @returns Sorted unique names, including SPECEMIT_API_BASE_URL; values are never included.
 */
export const mcpRuntimeEnvironmentNames = (
  definition: McpRuntimeDefinition,
): string[] =>
  [
    'SPECEMIT_API_BASE_URL',
    ...Object.values(definition.serverEnvironment),
    ...definition.authentication.flatMap(({ environment }) => environment),
  ]
    .filter((value, index, values) => values.indexOf(value) === index)
    .sort()
