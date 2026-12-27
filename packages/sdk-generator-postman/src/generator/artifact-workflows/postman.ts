/**
 * Converts canonical OpenAPI contracts to Postman collections and syncs
 * existing collections, through `openapi-to-postmanv2`. Before conversion the
 * contract is projected so every request, response (including `default`
 * responses) and parameter without an example gets a deterministic one from
 * the documentation sampler; the conversion itself then runs under
 * `withConversionRandom`, a random source seeded from the canonical document
 * hash, because the converter's bundled faker is otherwise random wherever it
 * still fakes a value. Together they make identical input and options produce
 * identical bytes. Converter-owned IDs are normalized afterwards and every
 * failure is an `ArtifactWorkflowError`.
 */
import type { PostmanServiceShape } from './postman.types'
import type { CollectionChange } from './postman.types'
export type { CollectionChange } from './postman.types'
import { observeOperation } from '@specemit/sdk-generator-shared/observability'
import {
  parseSpecificationInput,
  resolveObject,
} from '@specemit/sdk-generator-specification/generator/artifact-workflows/specification'
import * as Context from 'effect/Context'
import * as Effect from 'effect/Effect'
import * as Layer from 'effect/Layer'
import converter, { type Callback } from 'openapi-to-postmanv2'
import { collectDocsExamples } from '@specemit/sdk-generator-shared/generator/generate/docs/examples'
import { stringify } from 'yaml'
import { z } from 'zod'
import {
  isRecord,
  record,
  stableJson,
  workflowError,
  workflowFailure,
  type ArtifactWorkflowError,
} from '@specemit/sdk-generator-shared/generator/artifact-workflows/core'
import { sha256 } from '@specemit/sdk-generator-shared/generator/artifact-workflows/hash'
import {
  createArtifactManifest,
  safeArtifactName,
} from '@specemit/sdk-generator-shared/generator/artifact-workflows/manifest'
import { collectionRequests, validatePostmanCollection } from './postman-input'
import { withConversionRandom } from './conversion-random'
import type {
  ArtifactDiagnostic,
  CanonicalOpenApi,
  JsonObject,
  SpecificationInput,
} from '@specemit/sdk-generator-shared/generator/artifact-workflows/types'

import {
  postmanOptionsSchema,
  postmanSyncOptionsSchema,
  type PostmanSyncOptions,
  type PostmanOptions,
} from '@specemit/sdk-generator-shared/generator/artifact-workflows/contracts'
export { postmanOptionsSchema } from '@specemit/sdk-generator-shared/generator/artifact-workflows/contracts'
export type { PostmanOptions } from '@specemit/sdk-generator-shared/generator/artifact-workflows/contracts'

/**
 * Callback result for postman conversion.
 * @param start - Start supplied to this operation under its declared contract.
 * @param phase - Workflow phase used for public progress or diagnostic attribution.
 * @returns A lazy `Effect.Effect<JsonObject, ArtifactWorkflowError, never>`; execution and interruption belong to the caller's runtime.
 */
const callbackResult = (start: (callback: Callback) => void, phase: string) =>
  Effect.callback<JsonObject, ArtifactWorkflowError>((resume) => {
    try {
      start((error, result) => {
        const collection = result?.output?.find(
          (output) => output.type === 'collection',
        )?.data
        if (error || !result?.result || !isRecord(collection))
          resume(
            Effect.fail(
              workflowFailure(
                'POSTMAN_CONVERSION_FAILED',
                phase,
                'Postman conversion could not produce a valid collection.',
              ),
            ),
          )
        else resume(Effect.succeed(collection))
      })
    } catch (error) {
      resume(Effect.fail(workflowError(error, phase)))
    }
  })

/**
 * Normalize only converter-owned IDs, never example payload fields named `id`.
 * @param source - Source data or source identity consumed by this operation.
 * @param identity - Source/version identity used for cache or provenance comparison.
 * @returns The `JsonObject` result.
 */
export const stabilizeCollection = (
  source: JsonObject,
  identity: string,
): JsonObject => {
  const collection = structuredClone(source)

  /**
   * Id for postman conversion.
   * @param pointer - JSON Pointer identifying the relevant source location.
   * @returns The `string` result.
   */
  const id = (pointer: string) => {
    const hash = sha256(`${identity}:${pointer}`)
    return `${hash.slice(0, 8)}-${hash.slice(8, 12)}-5${hash.slice(13, 16)}-8${hash.slice(17, 20)}-${hash.slice(20, 32)}`
  }

  /**
   * Traverse nested postman conversion data using the owning operation's recursion state.
   * @param items - Input collection whose members are selected or transformed by this helper.
   * @param pointer - JSON Pointer identifying the relevant source location.
   * @returns Completion after the synchronous state change or validation.
   */
  const visit = (items: unknown, pointer: string): void => {
    if (!Array.isArray(items)) return
    items.forEach((item: unknown, index) => {
      if (!isRecord(item)) return
      const location = `${pointer}/${index}`
      item.id = id(location)
      visit(item.item, `${location}/item`)
      if (Array.isArray(item.response))
        item.response.forEach((response: unknown, responseIndex) => {
          if (isRecord(response))
            response.id = id(`${location}/response/${responseIndex}`)
        })
    })
  }
  record(collection.info)._postman_id = id('/info')
  visit(collection.item, '/item')
  return collection
}

/**
 * Export diagnostics for postman conversion.
 * @param canonical - Validated canonical contract retaining source identity, operations and diagnostics.
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns The `ArtifactDiagnostic[]` result.
 */
const exportDiagnostics = (
  canonical: CanonicalOpenApi,
  options: z.output<typeof postmanOptionsSchema>,
): ArtifactDiagnostic[] => {
  const diagnostics = [...canonical.diagnostics]

  /**
   * Note for postman conversion.
   * @param code - Code supplied to this operation under its declared contract.
   * @param message - Human-readable diagnostic text; telemetry omits sensitive payloads.
   * @param pointer - JSON Pointer identifying the relevant source location.
   * @returns The `number` result.
   */
  const note = (code: string, message: string, pointer?: string) =>
    diagnostics.push({
      code,
      message,
      phase: 'postman-export',
      severity: 'warning',
      dropped: true,
      ...(pointer === undefined ? {} : { pointer }),
    })
  if (canonical.webhookCount)
    note(
      'POSTMAN_WEBHOOKS_OMITTED',
      'Webhooks are not included in this request collection.',
      '/webhooks',
    )
  for (const operation of canonical.operations) {
    if (Object.keys(record(operation.operation.callbacks)).length)
      note(
        'POSTMAN_CALLBACKS_OMITTED',
        'Callbacks are not included in this request collection.',
        `${operation.pointer}/callbacks`,
      )
    if (operation.servers.length > 1)
      note(
        'POSTMAN_SERVERS_CONSOLIDATED',
        'The collection consolidates multiple servers; review the generated base URL.',
        operation.pointer,
      )
    if (operation.parameters.some((parameter) => parameter.in === 'cookie'))
      note(
        'POSTMAN_COOKIE_PARAMETER_LIMITATION',
        'The upstream converter does not retain cookie parameters as independent request fields.',
        operation.pointer,
      )
    if (Object.keys(record(operation.requestBody?.content)).length > 1)
      note(
        'POSTMAN_MEDIA_TYPE_CONSOLIDATED',
        'The collection chooses one request body media type.',
        `${operation.pointer}/requestBody`,
      )
    if (
      operation.security.length > 1 ||
      operation.security.some(
        (requirement) => Object.keys(requirement).length > 1,
      )
    )
      note(
        'POSTMAN_AUTH_ALTERNATIVES_CONSOLIDATED',
        'Postman auth cannot express every OpenAPI security alternative; review request authentication.',
        operation.pointer,
      )
  }
  if (options.schemaFaker)
    diagnostics.push({
      code: 'POSTMAN_GENERATED_EXAMPLES',
      severity: 'info',
      phase: 'postman-export',
      message:
        'Missing examples are generated from schemas with bounded reference resolution; recursive examples may be truncated.',
      inferred: true,
    })
  for (const [name, scheme] of Object.entries(
    record(record(canonical.document.components).securitySchemes),
  )) {
    const auth = record(scheme)
    if (!['apiKey', 'http', 'oauth2'].includes(String(auth.type)))
      note(
        'POSTMAN_AUTH_UNSUPPORTED',
        'This authentication scheme cannot be faithfully represented by Postman.',
        `/components/securitySchemes/${name}`,
      )
  }
  return diagnostics
}

// The converter's faker is random when example mode has no explicit example.
// Reuse the deterministic sampler already used for documentation on a projection.
/**
 * Export projection for postman conversion.
 * @param canonical - Validated canonical contract retaining source identity, operations and diagnostics.
 * @returns The `JsonObject` result.
 */
const exportProjection = (canonical: CanonicalOpenApi): JsonObject => {
  const document = structuredClone(canonical.document)

  /**
   * Traverse nested postman conversion data using the owning operation's recursion state.
   * @param value - Value examined or transformed by the declared operation.
   * @param response - Upstream response or parsed response model consumed at this stage.
   * @param statusMap - Whether `value` is an operation's `responses` map, whose `default` key is a response rather than a schema default.
   * @returns Completion after the synchronous state change or validation.
   */
  const visit = (value: unknown, response = false, statusMap = false): void => {
    if (!isRecord(value)) return
    if (
      isRecord(value.schema) &&
      value.example === undefined &&
      value.examples === undefined
    ) {
      try {
        const sample = collectDocsExamples(
          { schema: value.schema },
          canonical.document,
          response ? 'response' : 'request',
        )[0]
        if (sample) value.example = sample.value
      } catch {
        throw workflowFailure(
          'POSTMAN_EXAMPLE_UNSUPPORTED',
          'postman-export',
          'A schema could not produce a deterministic example. Disable schema faking or choose schema resolution.',
        )
      }
    }
    for (const [key, child] of Object.entries(value)) {
      // `default` is skipped as a schema default value, but in a `responses` map it is
      // the default response; skipping it left that response to the converter's random faker.
      const defaultResponse = statusMap && key === 'default'
      if (
        (!defaultResponse &&
          [
            'example',
            'examples',
            'default',
            'enum',
            'const',
            'schema',
          ].includes(key)) ||
        key.startsWith('x-')
      )
        continue
      if (Array.isArray(child)) child.forEach((item) => visit(item, response))
      else visit(child, response || key === 'responses', key === 'responses')
    }
  }
  visit(document)
  return document
}

/**
 * Convert a private canonical projection into a validated collection with deterministic generator-owned identifiers.
 * @param canonical - Validated canonical contract retaining source identity, operations and diagnostics.
 * @param input - Input accepted by this domain boundary; normalization and validation follow the declared contract.
 * @returns A lazy Effect yielding the declared result, with failures and required services retained in its type.
 * @see [Typechecked composition and test-Layer examples](../../../../sdk-generator/examples/composition.ts)
 */
export const exportPostman = Effect.fn('postman.export')(
  function* (canonical: CanonicalOpenApi, input: PostmanOptions = {}) {
    const parsed = postmanOptionsSchema.safeParse(input)
    if (!parsed.success)
      return yield* Effect.fail(
        workflowFailure(
          'INVALID_POSTMAN_OPTIONS',
          'options',
          'Unknown or invalid Postman conversion options.',
          undefined,
          400,
        ),
      )
    const options = parsed.data
    const working = yield* Effect.try({
      /**
       * Run the boundary operation so the owning Effect can translate its exception or rejection.
       * @returns The `JsonObject` result.
       */
      try: () =>
        options.schemaFaker
          ? exportProjection(canonical)
          : structuredClone(canonical.document),
      /**
       * Translate the external failure into the owning domain’s typed error while retaining its cause.
       * @param error - Failure inspected or translated at this boundary.
       * @returns The `ArtifactWorkflowError` result.
       */
      catch: (error) => workflowError(error, 'postman-export'),
    })
    // A collection request has one body format. Prefer JSON when the contract offers it;
    // the converter otherwise picks form encoding and flattens nested objects.
    /**
     * Prefer json for postman conversion.
     * @param value - Value examined or transformed by the declared operation.
     * @returns The `JsonObject` result.
     */
    const preferJson = (value: unknown) => {
      const definition = record(value)
      const content = record(definition.content)
      const media =
        Object.keys(content).find((type) => type === 'application/json') ??
        Object.keys(content).find((type) => type.endsWith('+json'))
      return media
        ? { ...definition, content: { [media]: content[media] } }
        : definition
    }
    for (const operation of canonical.operations) {
      const target = record(
        record(record(working.paths)[operation.path])[
          operation.method.toLowerCase()
        ],
      )
      const body = resolveObject(working, target.requestBody)
      if (target.requestBody) target.requestBody = preferJson(body)
      target.responses = Object.fromEntries(
        Object.entries(record(target.responses)).map(([status, response]) => [
          status,
          preferJson(resolveObject(working, response)),
        ]),
      )
    }
    const collection = yield* withConversionRandom(
      canonical.canonicalSha256,
      callbackResult(
        (callback) =>
          converter.convert(
            { type: 'json', data: working },
            { ...options, optimizeConversion: false, stackLimit: 10 },
            callback,
          ),
        'postman-export',
      ),
    )
    return yield* Effect.try({
      /**
       * Run the boundary operation so the owning Effect can translate its exception or rejection.
       * @returns The computed result under the existing postman conversion contract.
       */
      try: () => {
        const stable = stabilizeCollection(
          collection,
          canonical.canonicalSha256,
        )
        validatePostmanCollection(stable)
        const filename = `${safeArtifactName(String(record(canonical.document.info).title ?? 'api'))}.postman_collection.json`
        const diagnostics = exportDiagnostics(canonical, options)
        const content = stableJson(stable)
        return {
          collection: stable,
          filename,
          diagnostics,
          manifest: createArtifactManifest({
            canonical,
            artifactType: 'postman',
            options,
            files: [{ path: filename, content }],
            diagnostics,
          }),
        }
      },
      /**
       * Translate the external failure into the owning domain’s typed error while retaining its cause.
       * @param error - Failure inspected or translated at this boundary.
       * @returns The `ArtifactWorkflowError` result.
       */
      catch: (error) => workflowError(error, 'postman-export'),
    })
  },
  (program) =>
    observeOperation('postman.export', program, 'Info', (result) => ({
      operations: result.manifest.operationCount,
      diagnostics: result.diagnostics.length,
    })),
)

/**
 * Serialize canonical open api for postman conversion.
 * @param canonical - Validated canonical contract retaining source identity, operations and diagnostics.
 * @param includeProvenance - Whether to include the existing source/generator provenance fields.
 * @returns The computed result under the existing postman conversion contract.
 */
export const serializeCanonicalOpenApi = (
  canonical: CanonicalOpenApi,
  includeProvenance = false,
) => {
  const document = structuredClone(canonical.document)
  if (includeProvenance)
    document['x-specemit-provenance'] = {
      ...canonical.provenance,
      rawSha256: canonical.rawSha256,
      sourceFormat: canonical.sourceFormat,
    }
  const json = stableJson(document)
  const yaml = stringify(JSON.parse(json), {
    lineWidth: 0,
    aliasDuplicateObjects: false,
  })
  const filename = safeArtifactName(
    String(record(document.info).title ?? 'api'),
  )
  return {
    document,
    json,
    yaml,
    filename: `${filename}.openapi.json`,
    diagnostics: canonical.diagnostics,
    manifest: createArtifactManifest({
      canonical,
      artifactType: 'openapi',
      options: { includeProvenance },
      files: [
        { path: `${filename}.openapi.json`, content: json },
        { path: `${filename}.openapi.yaml`, content: yaml },
      ],
    }),
  }
}

/**
 * Indexed collection for postman conversion.
 * @param collection - Postman collection used as the conversion or synchronization input.
 * @returns The `Map<string, { pointer: string; indexPath: readonly number[]; name: string; item: JsonObject; }>` result.
 */
const indexedCollection = (collection: JsonObject) => {
  const identities = new Map<string, number>()
  return new Map(
    collectionRequests(collection).map((origin) => {
      let item = collection
      for (const index of origin.indexPath)
        item = record((item.item as unknown[])[index])
      const request = record(item.request)
      const url = request.url
      const parts = record(url).path
      const pathname = Array.isArray(parts)
        ? '/' + parts.join('/')
        : String(typeof url === 'string' ? url : record(url).raw ?? '')
            .replace(/^(?:https?:\/\/[^/]+|\{\{[^}]+\}\})/, '')
            .split('?')[0]
      const base = `${String(request.method ?? 'GET').toUpperCase()} ${pathname}`
      const count = (identities.get(base) ?? 0) + 1
      identities.set(base, count)
      return [`${base}#${count}`, { item, ...origin }]
    }),
  )
}

/**
 * Collection change report for postman conversion.
 * @param before - Previous snapshot used to determine retained and changed content.
 * @param after - Candidate snapshot compared against the previous snapshot.
 * @returns The `CollectionChange[]` result.
 */
export const collectionChangeReport = (
  before: JsonObject,
  after: JsonObject,
): CollectionChange[] => {
  const oldItems = indexedCollection(before)
  const newItems = indexedCollection(after)

  /**
   * Metadata for postman conversion.
   * @param collection - Postman collection used as the conversion or synchronization input.
   * @returns The `{ item: { [x: string]: unknown; }; name: string; pointer: string; indexPath: never[]; }` result.
   */
  const metadata = (collection: JsonObject) => {
    const { item: _item, ...data } = collection
    return {
      item: data,
      name: 'Collection settings',
      pointer: '/',
      indexPath: [],
    }
  }
  oldItems.set('collection', metadata(before))
  newItems.set('collection', metadata(after))

  /**
   * Clean for postman conversion.
   * @param value - Value examined or transformed by the declared operation.
   * @returns The `string` result.
   */
  const clean = (value: JsonObject) => {
    const { id: _id, ...content } = value
    return stableJson(content)
  }
  return [...new Set([...oldItems.keys(), ...newItems.keys()])]
    .sort()
    .map((identity) => {
      const old = oldItems.get(identity)
      const next = newItems.get(identity)
      const left = old ? clean(old.item) : undefined
      const right = next ? clean(next.item) : undefined
      return {
        kind: !old
          ? 'added'
          : !next
            ? 'removed'
            : left === right
              ? 'retained'
              : 'changed',
        identity,
        name: (next ?? old)!.name,
        pointer: (next ?? old)!.pointer,
        ...(left === undefined ? {} : { before: left }),
        ...(right === undefined ? {} : { after: right }),
        customContent: ['event', 'description', 'variable'].filter(
          (key) =>
            old?.item[key] !== undefined &&
            next?.item[key] !== undefined &&
            stableJson(old.item[key]) === stableJson(next.item[key]),
        ),
      }
    })
}

/**
 * Produce a reviewed collection candidate while preserving existing inert scripts, identities and custom content.
 * @param canonical - Validated canonical contract retaining source identity, operations and diagnostics.
 * @param collectionInput - Original collection input before validation and normalization.
 * @param input - Input accepted by this domain boundary; normalization and validation follow the declared contract.
 * @returns A lazy Effect yielding the declared result, with failures and required services retained in its type.
 * @see [Typechecked composition and test-Layer examples](../../../../sdk-generator/examples/composition.ts)
 */
export const syncPostmanCollection = Effect.fn('postman.sync')(
  function* (
    canonical: CanonicalOpenApi,
    collectionInput: SpecificationInput,
    input: PostmanSyncOptions = {},
  ) {
    const parsed = postmanSyncOptionsSchema.safeParse(input)
    if (!parsed.success)
      return yield* Effect.fail(
        workflowFailure(
          'INVALID_SYNC_OPTIONS',
          'options',
          'Invalid or unknown collection sync options.',
          undefined,
          400,
        ),
      )
    const options = parsed.data
    const current = yield* Effect.try({
      /**
       * Run the boundary operation so the owning Effect can translate its exception or rejection.
       * @returns The `{ source: string; document: JsonObject; format: "json" | "yaml"; }` result.
       */
      try: () => parseSpecificationInput(collectionInput),
      /**
       * Translate the external failure into the owning domain’s typed error while retaining its cause.
       * @param error - Failure inspected or translated at this boundary.
       * @returns The `ArtifactWorkflowError` result.
       */
      catch: (error) => workflowError(error, 'postman-sync'),
    })
    yield* Effect.try({
      /**
       * Run the boundary operation so the owning Effect can translate its exception or rejection.
       * @returns The `"2.0" | "2.1"` result.
       */
      try: () => validatePostmanCollection(current.document),
      /**
       * Translate the external failure into the owning domain’s typed error while retaining its cause.
       * @param error - Failure inspected or translated at this boundary.
       * @returns The `ArtifactWorkflowError` result.
       */
      catch: (error) => workflowError(error, 'postman-sync'),
    })
    const working = yield* Effect.try({
      /**
       * Run the boundary operation so the owning Effect can translate its exception or rejection.
       * @returns The `JsonObject` result.
       */
      try: () =>
        options.conversion.schemaFaker
          ? exportProjection(canonical)
          : structuredClone(canonical.document),
      /**
       * Translate the external failure into the owning domain’s typed error while retaining its cause.
       * @param error - Failure inspected or translated at this boundary.
       * @returns The `ArtifactWorkflowError` result.
       */
      catch: (error) => workflowError(error, 'postman-sync'),
    })
    const converted = yield* withConversionRandom(
      canonical.canonicalSha256,
      callbackResult(
        (callback) =>
          converter.syncCollection(
            { type: 'json', data: working },
            {
              ...options.conversion,
              optimizeConversion: false,
              stackLimit: 10,
            },
            structuredClone(current.document),
            {
              syncExamples: options.syncExamples,
              deleteOrphanedRequests: options.deleteOrphanedRequests,
            },
            callback,
          ),
        'postman-sync',
      ),
    )
    return yield* Effect.try({
      /**
       * Run the boundary operation so the owning Effect can translate its exception or rejection.
       * @returns The computed result under the existing postman conversion contract.
       */
      try: () => {
        // Upstream returns a Collection instance. Serialize inert collection data only.
        const output = JSON.parse(JSON.stringify(converted)) as JsonObject
        if (current.document.event !== undefined)
          output.event = structuredClone(current.document.event)
        const originalRequests = indexedCollection(current.document)
        for (const [identity, next] of indexedCollection(output)) {
          const previous = originalRequests.get(identity)
          if (previous?.item.event !== undefined)
            next.item.event = structuredClone(previous.item.event)
        }
        const originalIds = new Set<string>()
        const originalNodes = new Map<string, JsonObject>()

        /**
         * Find ids for postman conversion.
         * @param value - Value examined or transformed by the declared operation.
         * @returns Completion after the synchronous state change or validation.
         */
        const findIds = (value: unknown) => {
          if (!isRecord(value)) return
          for (const key of ['id', '_postman_id'])
            if (typeof value[key] === 'string') {
              originalIds.add(value[key])
              originalNodes.set(value[key], value)
            }
          if (Array.isArray(value.item)) value.item.forEach(findIds)
          if (Array.isArray(value.response)) value.response.forEach(findIds)
        }
        findIds(current.document)
        findIds(current.document.info)
        const collection = stabilizeCollection(
          output,
          canonical.canonicalSha256,
        )

        /**
         * Preserve ids for postman conversion.
         * @param original - Original representation whose existing identities must be preserved.
         * @param stable - Previously allocated stable representation used for matching.
         * @returns Completion after the synchronous state change or validation.
         */
        const preserveIds = (
          original: JsonObject,
          stable: JsonObject,
        ): void => {
          for (const key of ['id', '_postman_id'])
            if (
              typeof original[key] === 'string' &&
              originalIds.has(original[key])
            ) {
              stable[key] = original[key]
              const node = originalNodes.get(original[key])
              if (node?.event !== undefined)
                stable.event = structuredClone(node.event)
            }
          for (const key of ['item', 'response'])
            if (Array.isArray(original[key]))
              original[key].forEach((child: unknown, index: number) =>
                preserveIds(
                  record(child),
                  record((stable[key] as unknown[])[index]),
                ),
              )
        }
        preserveIds(output, collection)
        preserveIds(record(output.info), record(collection.info))
        record(collection.info).schema =
          'https://schema.getpostman.com/json/collection/v2.1.0/collection.json'
        validatePostmanCollection(collection)
        const diagnostics: ArtifactDiagnostic[] = [
          ...exportDiagnostics(canonical, options.conversion),
          {
            code: 'POSTMAN_SYNC_INERT_CONTENT',
            severity: 'info',
            phase: 'postman-sync',
            message:
              'Collection scripts and custom content remain inert data. Review the candidate before downloading; the upload is unchanged.',
          },
        ]
        const filename = `${safeArtifactName(String(record(collection.info).name ?? 'api'))}.synced.postman_collection.json`
        const changes = collectionChangeReport(current.document, collection)
        const content = stableJson(collection)
        return {
          collection,
          filename,
          diagnostics,
          changes,
          manifest: createArtifactManifest({
            canonical,
            artifactType: 'postman-sync',
            options: {
              ...options,
              collectionRawSha256: sha256(current.source),
            },
            files: [{ path: filename, content }],
            diagnostics,
          }),
        }
      },
      /**
       * Translate the external failure into the owning domain’s typed error while retaining its cause.
       * @param error - Failure inspected or translated at this boundary.
       * @returns The `ArtifactWorkflowError` result.
       */
      catch: (error) => workflowError(error, 'postman-sync'),
    })
  },
  (program) =>
    observeOperation('postman.sync', program, 'Info', (result) => ({
      operations: result.manifest.operationCount,
      diagnostics: result.diagnostics.length,
    })),
)

/**
 * Effect-native serialization; the synchronous legacy helper remains available.
 * @param canonical - Validated canonical contract retaining source identity, operations and diagnostics.
 * @param includeProvenance - Whether to include the existing source/generator provenance fields.
 * @returns A lazy Effect yielding the declared result, with failures and required services retained in its type.
 * @see [Typechecked composition and test-Layer examples](../../../../sdk-generator/examples/composition.ts)
 */
export const serializeCanonicalOpenApiEffect = Effect.fn('postman.serialize')(
  (canonical: CanonicalOpenApi, includeProvenance = false) =>
    observeOperation(
      'postman.serialize',
      Effect.try({
        /**
         * Run the boundary operation so the owning Effect can translate its exception or rejection.
         * @returns The computed result under the existing postman conversion contract.
         */
        try: () => serializeCanonicalOpenApi(canonical, includeProvenance),

        /**
         * Translate the external failure into the owning domain’s typed error while retaining its cause.
         * @param cause - Original failure value retained for typed recovery and diagnostics.
         * @returns The `ArtifactWorkflowError` result.
         */
        catch: (cause) => workflowError(cause, 'postman-export'),
      }),
    ),
)

/**
 * Substitutable domain capability for postman conversion.
 * @see [Typechecked composition and test-Layer examples](../../../../sdk-generator/examples/composition.ts)
 */
export class PostmanService extends Context.Service<
  PostmanService,
  PostmanServiceShape
>()('@specemit/PostmanService') {
  /**
   * Acquire the dependencies and invocation-owned state for postman conversion.
   * @returns A lazy Effect yielding the declared result, with failures and required services retained in its type.
   */
  static readonly make = Effect.gen(function* () {
    return PostmanService.of({
      export: exportPostman,
      sync: syncPostmanCollection,
      serialize: serializeCanonicalOpenApiEffect,
    })
  })

  /**
   * Provide the live domain contract; compose this Layer once per owning invocation.
   */
  static readonly layer = Layer.effect(this, this.make)
}
