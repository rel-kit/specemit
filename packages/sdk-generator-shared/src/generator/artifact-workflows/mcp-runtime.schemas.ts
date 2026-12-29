import { z } from 'zod'

/**
 * Json object used by MCP generation and execution.
 */
const jsonObject = z.record(z.string(), z.unknown())

/**
 * Executable validation contract for mcp runtime operation at the MCP generation and execution boundary.
 */
export const mcpRuntimeOperationSchema = z.strictObject({
  id: z.string().min(1),
  method: z.string().min(1),
  path: z.string().min(1),
  parameters: z.array(
    z.strictObject({
      name: z.string(),
      // Input property when it differs from the identifier of `name`.
      inputName: z.string().min(1).optional(),
      in: z.enum(['path', 'query', 'header', 'cookie']),
      style: z.string().optional(),
      explode: z.boolean().optional(),
    }),
  ),
  servers: z.array(
    z.strictObject({
      url: z.string(),
      variables: z
        .record(
          z.string(),
          z.strictObject({
            default: z.string(),
            enum: z.array(z.string()).optional(),
          }),
        )
        .optional(),
    }),
  ),
  security: z.array(z.record(z.string(), z.array(z.string()))),
  bodyMediaType: z.string().optional(),
  responseMediaTypes: z.array(z.string()).optional(),
  binaryFields: z.array(z.string()).optional(),
  // Declared `style` and `explode` of form-urlencoded body fields, by field name.
  bodyEncoding: z
    .record(
      z.string(),
      z.strictObject({ style: z.string(), explode: z.boolean() }),
    )
    .optional(),
})

/**
 * Executable validation contract for mcp runtime definition at the MCP generation and execution boundary.
 */
export const mcpRuntimeDefinitionSchema = z.strictObject({
  schemaVersion: z.literal(1),
  name: z.string().min(1),
  source: z.strictObject({
    rawSha256: z.string().regex(/^[a-f0-9]{64}$/),
    canonicalSha256: z.string().regex(/^[a-f0-9]{64}$/),
  }),
  timeoutMs: z.number().int().positive(),
  fixedBaseUrl: z.string().optional(),
  authentication: z.array(
    z.strictObject({
      scheme: z.string(),
      type: z.enum(['apiKey', 'bearer', 'basic']),
      location: z.enum(['header', 'query']).optional(),
      name: z.string().optional(),
      environment: z.array(z.string()),
    }),
  ),
  serverEnvironment: z.record(z.string(), z.string()),
  components: jsonObject,
  tools: z.array(
    z.strictObject({
      name: z.string().min(1),
      description: z.string(),
      inputSchema: jsonObject,
      outputSchema: jsonObject,
      annotations: jsonObject,
      operation: mcpRuntimeOperationSchema,
    }),
  ),
})
