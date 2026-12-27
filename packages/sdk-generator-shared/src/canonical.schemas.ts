import * as Schema from 'effect/Schema'

/** JSON object boundaries retain vendor extensions and executable contract fields. */
export const ContractObjectSchema = Schema.Record(Schema.String, Schema.Unknown)

/** Internal diagnostics preserve the public field names and optional values. */
export const DiagnosticSchema = Schema.Struct({
  code: Schema.String,
  severity: Schema.Literals(['info', 'warning', 'error']),
  phase: Schema.String,
  message: Schema.String,
  pointer: Schema.optional(Schema.String),
  operationId: Schema.optional(Schema.String),
  inferred: Schema.optional(Schema.Boolean),
  dropped: Schema.optional(Schema.Boolean),
})

/** Canonical operation identities and request/response projections used by every adapter. */
export const ContractOperationSchema = Schema.Struct({
  key: Schema.String,
  operationId: Schema.String,
  originalOperationId: Schema.optional(Schema.String),
  method: Schema.String,
  path: Schema.String,
  pointer: Schema.String,
  tags: Schema.Array(Schema.String),
  parameters: Schema.Array(ContractObjectSchema),
  requestBody: Schema.optional(ContractObjectSchema),
  responses: ContractObjectSchema,
  security: Schema.Array(
    Schema.Record(Schema.String, Schema.Array(Schema.String)),
  ),
  servers: Schema.Array(ContractObjectSchema),
  operation: ContractObjectSchema,
})

/** Decoded internal canonical model; public request and worker wire schemas remain Zod. */
export const CanonicalModelSchema = Schema.Struct({
  document: ContractObjectSchema,
  originalSource: Schema.String,
  sourceFormat: Schema.Literals([
    'openapi-json',
    'openapi-yaml',
    'swagger-json',
    'swagger-yaml',
    'postman-collection',
  ]),
  sourceVersion: Schema.String,
  rawSha256: Schema.String,
  canonicalSha256: Schema.String,
  operations: Schema.Array(ContractOperationSchema),
  schemaCount: Schema.Number,
  webhookCount: Schema.Number,
  diagnostics: Schema.Array(DiagnosticSchema),
  provenance: Schema.Struct({
    trust: Schema.Literal('user_uploaded'),
    contractCompleteness: Schema.Literals(['declared', 'inferred']),
    sourcePointers: Schema.optional(
      Schema.Array(
        Schema.Struct({
          pointer: Schema.String,
          method: Schema.String,
          path: Schema.String,
        }),
      ),
    ),
  }),
})
