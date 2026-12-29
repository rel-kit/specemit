/**
 * Renders the embedded TypeScript SDK that generated MCP projects call. It
 * projects the selected canonical operations into an SDK configuration, runs
 * the SDK generator in memory and keeps only the client, core and resource
 * files the MCP project needs. The generator comes from the caller's context
 * when present (so `makeMcpLive(platform)` controls its platform), otherwise
 * from the Bun `GeneratorLive` as before.
 */
import type { McpSdkOperation, McpSdkDomain } from './sdk.types'
export type { McpSdkOperation, McpSdkDomain } from './sdk.types'
import * as Effect from 'effect/Effect'
import {
  createClientProgram,
  withCallerOrDefaultGenerator,
} from '../effect-core/GeneratorRuntime'
import {
  getOperationNamespaceName,
  getOperationResourceName,
  toIdentifier,
  toPascalIdentifier,
  toSdkFileSegment,
} from '@specemit/sdk-generator-shared/generator/generate/oopUtils'
import { getOperationName } from '../../openapi/common/parser/operation'
import {
  derivedOperationNames,
  explicitOperationName,
} from './derived-operation-names'
import type { Operation } from '../../openapi/index'
import type { Client } from '@specemit/sdk-generator-shared/types/client'
import type { Config } from '@specemit/sdk-generator-shared/types/config'
import type { SdkGrouping } from '@specemit/sdk-generator-shared/generator/generate/sdkGrouping.types'
import { tagGroupingSummaryCode } from '@specemit/sdk-generator-shared/generator/generate/sdkGrouping.constants'
import type { GenerationIssue } from '@specemit/sdk-generator-shared/types/issues'
import { freezeConfig } from '@specemit/sdk-generator-shared/utils/core/config'
import { prepareSdkProjection } from '@specemit/sdk-generator-shared/generator/artifact-workflows/sdk-projection'
import {
  record,
  workflowError,
  workflowFailure,
} from '@specemit/sdk-generator-shared/generator/artifact-workflows/core'
import type {
  ArtifactDiagnostic,
  ArtifactFile,
  CanonicalOpenApi,
  ContractOperation,
  JsonObject,
} from '@specemit/sdk-generator-shared/generator/artifact-workflows/types'

/**
 * Resolve sdk operation names according to the SDK generation contract.
 * @param operations - Selected operations in their existing declaration order.
 * @returns The `ReadonlyMap<string, string>` result.
 */
export const resolveSdkOperationNames = (
  operations: readonly ContractOperation[],
): ReadonlyMap<string, string> => {
  const usedNames = new Set<string>()
  // An operation without an `operationId` takes its method-and-path name when
  // that is unique, instead of the hashed identifier canonicalization gave it.
  const derived = derivedOperationNames(operations)
  return new Map(
    operations.map((operation) => {
      const requested =
        derived.get(operation.key) ?? explicitOperationName(operation)
      // The SDK parser normalizes the projected operationId once more.
      const base = getOperationName(operation.path, operation.method, requested)
      let name = base
      let suffix = 2
      while (usedNames.has(name.toLocaleLowerCase('en-US')))
        name = `${base}${suffix++}`
      usedNames.add(name.toLocaleLowerCase('en-US'))
      return [operation.key, name]
    }),
  )
}

/**
 * Domain slug for SDK generation.
 * @param operation - Operation identity or model selected by the owning workflow.
 * @returns The `string` result.
 */
const domainSlug = (operation: ContractOperation): string => {
  /**
   * Path segment for SDK generation.
   */
  const pathSegment = operation.path
    .split('/')
    .find((segment) => segment && !segment.includes('{'))
  const source = operation.tags[0] ?? pathSegment ?? 'general'
  return (
    source
      .toLocaleLowerCase('en-US')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'general'
  )
}

/**
 * Sdk document for SDK generation.
 * @param canonical - Validated canonical contract retaining source identity, operations and diagnostics.
 * @param operations - Selected operations in their existing declaration order.
 * @param operationNames - Allocated public names for the selected operations.
 * @returns The `JsonObject` result.
 */
const sdkDocument = (
  canonical: CanonicalOpenApi,
  operations: readonly ContractOperation[],
  operationNames: ReadonlyMap<string, string>,
): JsonObject => {
  const document = structuredClone(canonical.document)
  const paths: JsonObject = {}
  for (const operation of operations) {
    const pathItem = record(paths[operation.path])
    paths[operation.path] = pathItem
    pathItem[operation.method.toLocaleLowerCase('en-US')] = {
      ...operation.operation,
      operationId: operationNames.get(operation.key),
      parameters: operation.parameters,
    }
  }
  document.paths = paths
  return prepareSdkProjection(document).document
}

/**
 * Sdk config for SDK generation.
 * @param input - Input accepted by this domain boundary; normalization and validation follow the declared contract.
 * @param grouping - How the embedded SDK arranges its operations; left out of the config when `undefined`, which means `path`.
 * @returns The computed result under the existing SDK generation contract.
 */
const sdkConfig = (
  input: JsonObject,
  grouping: SdkGrouping | undefined,
): Config =>
  freezeConfig({
    client: { inline: false, name: 'fetch' },
    configFile: '',
    debug: false,
    dryRun: true,
    exportCore: true,
    ...(grouping === undefined ? {} : { grouping }),
    generationOptions: {
      includeTests: { value: false },
      outputLanguage: { issues: [], value: 'typescript' },
    },
    input,
    name: 'SdkClient',
    output: {
      format: false,
      lint: false,
      path: '/generated-mcp-sdk',
    },
    outputLanguage: 'typescript',
    includeTests: false,
    plugins: [],
    schemas: { export: false, type: 'json' },
    services: {
      asClass: false,
      export: true,
      name: '{{name}}Service',
      operationId: true,
      response: 'body',
    },
    types: {
      dates: false,
      enums: false,
      export: true,
      name: 'preserve',
      tree: false,
    },
    useOptions: true,
  })

/**
 * Rewrite sdk module for SDK generation.
 * @param content - Exact text or bytes consumed by this boundary.
 * @returns The `string` result.
 */
const rewriteSdkModule = (content: string): string =>
  content.replace(
    /(\b(?:from|import)\s+)(['"])(\.\.?\/[^'"]+)\2/gu,
    (statement, prefix: string, quote: string, specifier: string) =>
      specifier.endsWith('.js')
        ? statement
        : `${prefix}${quote}${specifier}.js${quote}`,
  )

/**
 * Pick the grouping note of the embedded SDK for the MCP project's report.
 * @param issues - Issues of the embedded SDK's parser.
 * @returns The `SDK_GROUPED_BY_TAG` note as an artifact diagnostic of the `client` phase; empty in `path` mode.
 */
const groupingDiagnostics = (
  issues: readonly GenerationIssue[] | undefined,
): ArtifactDiagnostic[] =>
  (issues ?? [])
    .filter((issue) => issue.code === tagGroupingSummaryCode)
    .map((issue) => ({
      code: issue.code,
      severity: 'info',
      phase: 'client',
      message: issue.message,
    }))

/**
 * Build mcp sdk while retaining the SDK generation conventions.
 * @param canonical - Validated canonical contract retaining source identity, operations and diagnostics.
 * @param operations - Selected operations in their existing declaration order.
 * @param operationNames - Allocated public names for the selected operations.
 * @param grouping - The `grouping` option of the embedded SDK; `undefined` keeps the path-based layout. It decides the resource files, and so the domains returned here.
 * @returns A lazy `Effect.Effect<{ files: ArtifactFile[]; domains: McpSdkDomain[]; diagnostics: ArtifactDiagnostic[]; }, unknown, never>`; execution and interruption belong to the caller's runtime.
 */
export const generateMcpSdk = (
  canonical: CanonicalOpenApi,
  operations: readonly ContractOperation[],
  operationNames: ReadonlyMap<string, string>,
  grouping?: SdkGrouping,
): Effect.Effect<
  {
    /**
     * Files retained by the SDK generation contract.
     */
    files: ArtifactFile[]

    /**
     * Domains retained by the SDK generation contract.
     */
    domains: McpSdkDomain[]

    /**
     * The embedded SDK's `SDK_GROUPED_BY_TAG` note, when it grouped by tag; empty otherwise.
     */
    diagnostics: ArtifactDiagnostic[]
  },
  unknown
> =>
  withCallerOrDefaultGenerator(
    createClientProgram([
      sdkConfig(sdkDocument(canonical, operations, operationNames), grouping),
    ]),
  ).pipe(
    Effect.flatMap((clients) =>
      Effect.try({
        /**
         * Run the boundary operation so the owning Effect can translate its exception or rejection.
         * @returns The computed result under the existing SDK generation contract.
         */
        try: () => {
          const client = clients[0]
          if (!client)
            throw workflowFailure(
              'SDK_OUTPUT_MISSING',
              'client',
              'SDK generation produced no client.',
            )

          const generated = client.generatedArtifacts ?? []

          /**
           * Retained for SDK generation.
           */
          const retained = generated.filter(
            ({ path }) =>
              !['core/BaseHttpRequest.ts', 'core/FetchHttpRequest.ts'].includes(
                path,
              ) &&
              (path === 'index.ts' ||
                path === 'client.ts' ||
                path.startsWith('core/') ||
                path.startsWith('resources/') ||
                path === 'shared.schemas.ts' ||
                path === 'shared.types.ts'),
          )
          if (!retained.some(({ path }) => path === 'index.ts'))
            throw workflowFailure(
              'SDK_OUTPUT_MISSING',
              'client',
              'SDK generation did not produce its entrypoint.',
            )

          const parsedOperations = new Map<string, Operation>(
            client.services.flatMap((service) =>
              service.operations.map(
                (operation) =>
                  [`${operation.method} ${operation.path}`, operation] as const,
              ),
            ),
          )
          const domains = new Map<
            string,
            {
              /**
               * Domain retained by the SDK generation contract.
               */
              domain: string

              /**
               * Identifier retained by the SDK generation contract.
               */
              identifier: string

              /**
               * Resource class retained by the SDK generation contract.
               */
              resourceClass: string

              /**
               * Resource file retained by the SDK generation contract.
               */
              resourceFile: string

              /**
               * Schema registry retained by the SDK generation contract.
               */
              schemaRegistry: string

              /**
               * Operations retained by the SDK generation contract.
               */
              operations: McpSdkOperation[]
            }
          >()
          const usedIdentifiers = new Set<string>()
          for (const operation of operations) {
            const parsed = parsedOperations.get(
              `${operation.method.toUpperCase()} ${operation.path}`,
            )
            if (!parsed)
              throw workflowFailure(
                'SDK_OPERATION_MISSING',
                'client',
                'SDK generation did not produce the selected operation.',
                operation.pointer,
              )
            const namespace = toSdkFileSegment(
              getOperationNamespaceName(parsed),
              'api',
            )
            const resource = toSdkFileSegment(
              getOperationResourceName(parsed),
              'default',
            )
            const resourceFile = `resources/${namespace}/${resource}`

            /**
             * Generated resource for SDK generation.
             */
            const generatedResource = generated.find(
              ({ path }) => path === `${resourceFile}.ts`,
            )
            const resourceClass = generatedResource?.content.match(
              /export class\s+([A-Za-z_$][\w$]*)/,
            )?.[1]
            if (!resourceClass)
              throw workflowFailure(
                'SDK_RESOURCE_MISSING',
                'client',
                'SDK generation did not produce the selected resource class.',
                operation.pointer,
              )
            let current = domains.get(resourceFile)
            if (!current) {
              const baseIdentifier = toPascalIdentifier(resource, 'Resource')
              let identifier = baseIdentifier
              let suffix = 2
              while (usedIdentifiers.has(identifier))
                identifier = `${baseIdentifier}${suffix++}`
              usedIdentifiers.add(identifier)
              current = {
                domain: domainSlug(operation),
                identifier,
                resourceClass,
                resourceFile,
                schemaRegistry: `${toIdentifier(resource, 'resource')}Schemas`,
                operations: [],
              }
            }
            current.operations.push({
              operation,
              name: operationNames.get(operation.key)!,
            })
            domains.set(resourceFile, current)
          }

          return {
            files: retained.map(({ path, content }) => ({
              path: `src/sdk/${path}`,
              content: rewriteSdkModule(content),
            })),
            domains: [...domains.values()],
            diagnostics: groupingDiagnostics(client.issues),
          }
        },
        /**
         * Translate the external failure into the owning domain’s typed error while retaining its cause.
         * @param error - Failure inspected or translated at this boundary.
         * @returns The `ArtifactWorkflowError` result.
         */
        catch: (error) => workflowError(error, 'client'),
      }),
    ),
  )
