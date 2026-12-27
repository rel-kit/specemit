/**
 * Json object contract used by SDK generation.
 */
export type JsonObject = Record<string, unknown>

/**
 * Schema diagnostic contract used by SDK generation.
 */
export type SchemaDiagnostic = {
  /**
   * Code retained by the SDK generation contract.
   */
  readonly code: string

  /**
   * Severity retained by the SDK generation contract.
   */
  readonly severity: 'warning'

  /**
   * Current workflow stage used for progress, attribution and duration accounting.
   */
  readonly phase: 'mcp-schema'

  /**
   * Message retained by the SDK generation contract.
   */
  readonly message: string

  /**
   * Pointer retained by the SDK generation contract.
   */
  readonly pointer?: string
}

/**
 * Schema backend contract used by SDK generation.
 */
export type SchemaBackend = 'zod' | 'valibot'

/**
 * Direction contract used by SDK generation.
 */
export type Direction = 'input' | 'output'
