import { z } from 'zod'
import { mcpRuntimeDefinitionSchema } from './mcp-runtime.schemas'
import { sdkGroupingModes } from '../generate/sdkGrouping'

/**
 * Ids used by portable generator contracts.
 */
const ids = z.array(z.string().min(1).max(512)).max(50_000)

/**
 * The MCP server as a package of a monorepo: its name, the SDK package it uses
 * and the conventions of the repository. The package cannot be installed on its
 * own, so callers refuse `includeDockerfile` together with it.
 */
export const mcpPackageSchema = z.strictObject({
  name: z.string().min(1),
  sdk: z.strictObject({
    name: z.string().min(1),
    // `workspace:*` or `*`, whichever the package manager links.
    dependencyRange: z.enum(['workspace:*', '*']),
  }),
  packageManager: z.enum(['bun', 'npm', 'pnpm', 'yarn']),
  typeCheckScript: z.string().min(1).optional(),
  typescriptVersion: z.string().min(1).optional(),
})

/**
 * Executable validation contract for mcp options at the portable generator contracts boundary.
 */
export const mcpOptionsSchema = z.strictObject({
  transport: z.enum(['stdio', 'streamable-http', 'both']).default('stdio'),
  name: z
    .string()
    .regex(/^[a-z][a-z0-9-]{0,69}$/)
    .default('generated-api-mcp'),
  tags: ids.optional(),
  operationIds: ids.optional(),
  methods: z
    .array(
      z.enum([
        'GET',
        'POST',
        'PUT',
        'PATCH',
        'DELETE',
        'HEAD',
        'OPTIONS',
        'TRACE',
      ]),
    )
    .optional(),
  excludeTags: ids.optional(),
  excludeOperationIds: ids.optional(),
  includeDeprecated: z.boolean().default(false),
  includeInternal: z.boolean().default(false),
  readOnly: z.boolean().default(false),
  acknowledgeLargeSelection: z.boolean().default(false),
  // Fail instead of skipping an operation that cannot become a tool; unset keeps the manifest unchanged.
  strict: z.boolean().optional(),
  // How the embedded SDK arranges its operations; unset means `path` and keeps the manifest unchanged.
  grouping: z.enum(sdkGroupingModes).optional(),
  includeSource: z.boolean().default(false),
  includeDockerfile: z.boolean().default(false),
  baseUrl: z
    .string()
    .url()
    .max(2048)
    .refine((value) => {
      const url = new URL(value)
      return (
        ['https:', 'http:'].includes(url.protocol) &&
        !url.username &&
        !url.password &&
        !url.search &&
        !url.hash
      )
    }, 'Base URL must be HTTP(S), without credentials, query or fragment.')
    .optional(),
  timeoutMs: z.number().int().min(100).max(120_000).default(30_000),
  // Generate a workspace package on top of an SDK package; unset keeps the standalone project and its manifest.
  package: mcpPackageSchema.optional(),
})

/**
 * Executable validation contract for postman options at the portable generator contracts boundary.
 */
export const postmanOptionsSchema = z.strictObject({
  folderStrategy: z.enum(['Paths', 'Tags']).default('Tags'),
  requestNameSource: z.enum(['URL', 'Fallback']).default('Fallback'),
  requestParametersResolution: z.enum(['Example', 'Schema']).default('Example'),
  exampleParametersResolution: z.enum(['Example', 'Schema']).default('Example'),
  includeAuthInfoInExample: z.boolean().default(false),
  schemaFaker: z.boolean().default(true),
})

/**
 * Executable validation contract for postman sync options at the portable generator contracts boundary.
 */
export const postmanSyncOptionsSchema = z.strictObject({
  syncExamples: z.boolean().default(false),
  deleteOrphanedRequests: z.boolean().default(false),
  conversion: postmanOptionsSchema.prefault({}),
})

/**
 * Executable validation contract for source at the portable generator contracts boundary.
 */
export const sourceSchema = z.strictObject({
  content: z
    .string()
    .min(1)
    .max(50 * 1024 * 1024),
  filename: z.string().min(1).max(255).optional(),
})

/**
 * Executable validation contract for artifact request at the portable generator contracts boundary.
 */
export const artifactRequestSchema = z.discriminatedUnion('action', [
  z.strictObject({ action: z.literal('inspect'), source: sourceSchema }),
  z.strictObject({
    action: z.literal('postman-export'),
    source: sourceSchema,
    options: postmanOptionsSchema.prefault({}),
  }),
  z.strictObject({
    action: z.literal('openapi-export'),
    source: sourceSchema,
    options: z
      .strictObject({ includeProvenance: z.boolean().default(false) })
      .default({ includeProvenance: false }),
  }),
  z.strictObject({
    action: z.literal('mcp'),
    source: sourceSchema,
    options: mcpOptionsSchema.prefault({}),
  }),
  z.strictObject({
    action: z.literal('postman-sync'),
    source: sourceSchema,
    collection: sourceSchema,
    options: postmanSyncOptionsSchema.prefault({}),
  }),
  z.strictObject({
    action: z.literal('scalar-reference'),
    source: sourceSchema,
    options: z.strictObject({}).default({}),
  }),
])

/**
 * Executable validation contract for generate scalar input at the portable generator contracts boundary.
 */
export const generateScalarInputSchema = artifactRequestSchema.options[5].omit({
  action: true,
})

/**
 * Executable validation contract for artifact diagnostic at the portable generator contracts boundary.
 */
export const artifactDiagnosticSchema = z.object({
  code: z.string(),
  severity: z.enum(['info', 'warning', 'error']),
  phase: z.string(),
  message: z.string(),
  pointer: z.string().optional(),
  operationId: z.string().optional(),
  inferred: z.boolean().optional(),
  dropped: z.boolean().optional(),
})

/**
 * Hash used by portable generator contracts.
 */
const hash = z.string().regex(/^[a-f0-9]{64}$/)

/**
 * Project identity used by portable generator contracts.
 */
const projectIdentity = z.string().regex(/^[A-Za-z0-9_-]{1,100}$/)

/**
 * Executable validation contract for artifact project reference at the portable generator contracts boundary.
 */
export const artifactProjectReferenceSchema = z.strictObject({
  projectId: projectIdentity,
  revisionId: projectIdentity,
})

/**
 * Format used by portable generator contracts.
 */
const format = z.enum([
  'openapi-json',
  'openapi-yaml',
  'swagger-json',
  'swagger-yaml',
  'postman-collection',
])

/**
 * Executable validation contract for artifact manifest at the portable generator contracts boundary.
 */
export const artifactManifestSchema = z.object({
  schemaVersion: z.literal(1),
  artifactId: hash,
  artifactType: z.enum([
    'openapi',
    'postman',
    'mcp-server',
    'postman-sync',
    'scalar-reference',
  ]),
  createdAt: z.string(),
  projectReference: artifactProjectReferenceSchema.optional(),
  source: z.object({
    sourceFormat: format,
    sourceVersion: z.string(),
    rawSha256: hash,
    canonicalSha256: hash,
    provenance: z.object({
      sourcePointers: z
        .array(
          z.object({
            pointer: z.string(),
            method: z.string(),
            path: z.string(),
          }),
        )
        .optional(),
      trust: z.literal('user_uploaded'),
      contractCompleteness: z.enum(['declared', 'inferred']),
    }),
  }),
  generator: z.object({
    name: z.string(),
    version: z.string(),
    templateVersion: z.string(),
    dependencies: z.record(z.string(), z.string()),
  }),
  options: z.record(z.string(), z.unknown()),
  operationCount: z.number().int(),
  includedOperationIds: z.array(z.string()),
  excludedOperationIds: z.array(z.string()),
  diagnostics: z.array(artifactDiagnosticSchema),
  files: z.array(
    z.object({ path: z.string(), sha256: hash, size: z.number().int() }),
  ),
})

/**
 * Executable validation contract for workflow result at the portable generator contracts boundary.
 */
export const workflowResultSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('background-required'),
    reason: z.enum(['input-size', 'tool-count']),
  }),
  z.object({
    kind: z.literal('inspection'),
    title: z.string(),
    rawSha256: hash,
    canonicalSha256: hash,
    sourceFormat: format,
    sourceVersion: z.string(),
    operationCount: z.number().int(),
    schemaCount: z.number().int(),
    diagnostics: z.array(artifactDiagnosticSchema),
    operations: z.array(
      z.object({
        key: z.string(),
        operationId: z.string(),
        method: z.string(),
        path: z.string(),
        tags: z.array(z.string()),
        deprecated: z.boolean(),
        internal: z.boolean(),
      }),
    ),
    presets: z.array(
      z.object({
        name: z.string(),
        tags: z.array(z.string()),
        operationCount: z.number().int(),
      }),
    ),
  }),
  z.object({
    kind: z.literal('artifact'),
    canonicalJson: z.string(),
    filename: z.string(),
    mediaType: z.string(),
    files: z.array(z.object({ path: z.string(), content: z.string() })),
    manifest: artifactManifestSchema,
    diagnostics: z.array(artifactDiagnosticSchema),
    changes: z
      .array(
        z.object({
          kind: z.enum(['added', 'changed', 'removed', 'retained']),
          identity: z.string(),
          name: z.string(),
          pointer: z.string(),
          before: z.string().optional(),
          after: z.string().optional(),
          customContent: z.array(z.string()),
        }),
      )
      .optional(),
    archiveBase64: z.string().optional(),
    collection: z.record(z.string(), z.unknown()).optional(),
    document: z.record(z.string(), z.unknown()).optional(),
    json: z.string().optional(),
    yaml: z.string().optional(),
    authentication: z
      .array(z.object({ scheme: z.string(), environment: z.array(z.string()) }))
      .optional(),
    runtimeDefinition: mcpRuntimeDefinitionSchema.optional(),
  }),
])

/**
 * Executable validation contract for artifact response at the portable generator contracts boundary.
 */
export const artifactResponseSchema = z.discriminatedUnion('ok', [
  z.object({
    ok: z.literal(true),
    requestId: z.string(),
    result: workflowResultSchema,
  }),
  z.object({
    ok: z.literal(false),
    requestId: z.string(),
    error: z.string(),
    diagnostics: z.array(artifactDiagnosticSchema),
  }),
])

/**
 * Executable validation contract for inspect specification input at the portable generator contracts boundary.
 */
export const inspectSpecificationInputSchema =
  artifactRequestSchema.options[0].omit({ action: true })

/**
 * Executable validation contract for openapi to postman input at the portable generator contracts boundary.
 */
export const openapiToPostmanInputSchema =
  artifactRequestSchema.options[1].omit({ action: true })

/**
 * Executable validation contract for postman to openapi input at the portable generator contracts boundary.
 */
export const postmanToOpenapiInputSchema =
  artifactRequestSchema.options[2].omit({ action: true })

/**
 * Executable validation contract for generate mcp input at the portable generator contracts boundary.
 */
export const generateMcpInputSchema = artifactRequestSchema.options[3].omit({
  action: true,
})

/**
 * Executable validation contract for sync collection input at the portable generator contracts boundary.
 */
export const syncCollectionInputSchema = artifactRequestSchema.options[4].omit({
  action: true,
})

/**
 * Executable validation contract for project artifact input at the portable generator contracts boundary.
 */
export const projectArtifactInputSchema = z.strictObject({
  projectId: projectIdentity,
  revisionId: projectIdentity,
  generation: z.discriminatedUnion('action', [
    z.strictObject({
      action: z.literal('scalar-reference'),
      options: z.strictObject({}).default({}),
    }),
    z.strictObject({
      action: z.literal('postman-export'),
      options: postmanOptionsSchema.prefault({}),
    }),
    z.strictObject({
      action: z.literal('openapi-export'),
      options: z
        .strictObject({ includeProvenance: z.boolean().default(false) })
        .prefault({}),
    }),
    z.strictObject({
      action: z.literal('mcp'),
      options: mcpOptionsSchema.prefault({}),
    }),
    z.strictObject({
      action: z.literal('postman-sync'),
      collection: sourceSchema,
      options: postmanSyncOptionsSchema.prefault({}),
    }),
  ]),
})

/**
 * Executable validation contract for project artifact history input at the portable generator contracts boundary.
 */
export const projectArtifactHistoryInputSchema = z.strictObject({
  projectId: projectIdentity,
  cursor: z.string().max(2048).optional(),
})

/**
 * Executable validation contract for project job input at the portable generator contracts boundary.
 */
export const projectJobInputSchema = z.strictObject({
  projectId: projectIdentity,
  jobId: z.string().uuid(),
})

/**
 * Executable validation contract for job phase at the portable generator contracts boundary.
 */
export const jobPhaseSchema = z.enum([
  'queued',
  'canonicalize',
  'convert',
  'select',
  'schemas',
  'client',
  'verify',
  'archive',
  'persist',
  'complete',
])

/**
 * Executable validation contract for generation job at the portable generator contracts boundary.
 */
export const generationJobSchema = z.strictObject({
  schemaVersion: z.literal(1),
  jobId: z.string().uuid(),
  projectId: projectIdentity,
  revisionId: projectIdentity,
  generationId: projectIdentity,
  sourceId: projectIdentity,
  sourceHash: hash,
  cacheKey: hash,
  requestKey: z.string(),
  state: z.enum(['queued', 'running', 'succeeded', 'failed', 'cancelled']),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
  startedAt: z.string().datetime().optional(),
  completedAt: z.string().datetime().optional(),
  attempt: z.number().int().min(0).max(3),
  phase: jobPhaseSchema,
  lease: z
    .strictObject({ owner: z.string().uuid(), expiresAt: z.number().int() })
    .optional(),
  artifactKey: z.string().optional(),
  cacheHit: z.boolean().default(false),
  diagnostics: z.array(artifactDiagnosticSchema),
})

// Public owner projection excludes storage keys and lease ownership.
/**
 * Executable validation contract for generation job view at the portable generator contracts boundary.
 */
export const generationJobViewSchema = generationJobSchema.omit({
  requestKey: true,
  lease: true,
  artifactKey: true,
  cacheKey: true,
})

/**
 * Executable validation contract for generation job response at the portable generator contracts boundary.
 */
export const generationJobResponseSchema = z.object({
  job: generationJobViewSchema,
})

/**
 * Executable validation contract for generation history response at the portable generator contracts boundary.
 */
export const generationHistoryResponseSchema = z.object({
  jobs: z.array(generationJobViewSchema),
  cursor: z.string().optional(),
})

// Private process protocol; these commands are not accepted by public artifact routes.
/**
 * Executable validation contract for specification process request at the portable generator contracts boundary.
 */
export const specificationProcessRequestSchema = z.strictObject({
  action: z.literal('prepare-documentation'),
  source: sourceSchema,
  preview: z.boolean(),
})

/**
 * Executable validation contract for canonical open api at the portable generator contracts boundary.
 */
export const canonicalOpenApiSchema = z.object({
  document: z.record(z.string(), z.unknown()),
  originalSource: z.string(),
  sourceFormat: z.enum([
    'openapi-json',
    'openapi-yaml',
    'swagger-json',
    'swagger-yaml',
    'postman-collection',
  ]),
  sourceVersion: z.string(),
  rawSha256: z.string().regex(/^[a-f0-9]{64}$/),
  canonicalSha256: z.string().regex(/^[a-f0-9]{64}$/),
  schemaCount: z.number().int().nonnegative(),
  webhookCount: z.number().int().nonnegative(),
  diagnostics: z.array(artifactDiagnosticSchema),
  provenance: z.object({
    trust: z.literal('user_uploaded'),
    contractCompleteness: z.enum(['declared', 'inferred']),
    sourcePointers: z
      .array(
        z.object({ pointer: z.string(), method: z.string(), path: z.string() }),
      )
      .optional(),
  }),
  operations: z.array(
    z.object({
      key: z.string(),
      operationId: z.string(),
      originalOperationId: z.string().optional(),
      method: z.string(),
      path: z.string(),
      pointer: z.string(),
      tags: z.array(z.string()),
      parameters: z.array(z.record(z.string(), z.unknown())),
      requestBody: z.record(z.string(), z.unknown()).optional(),
      responses: z.record(z.string(), z.unknown()),
      security: z.array(z.record(z.string(), z.array(z.string()))),
      servers: z.array(z.record(z.string(), z.unknown())),
      operation: z.record(z.string(), z.unknown()),
    }),
  ),
})

/**
 * Executable validation contract for specification process result at the portable generator contracts boundary.
 */
export const specificationProcessResultSchema = z.object({
  canonical: canonicalOpenApiSchema,
  preview: z.unknown().optional(),
})
