/**
 * How serious a generation issue is. `info` reports a decision the generator
 * made that needs no action, `warning` one the caller may want to act on, and
 * `error` one that blocks the output.
 */
export type GenerationIssueSeverity = 'info' | 'warning' | 'error'

/**
 * Generation issue source kind contract used by portable generator contracts.
 */
export type GenerationIssueSourceKind =
  | 'artifact'
  | 'config'
  | 'openapi'
  | 'operation'
  | 'parameter'
  | 'request-body'
  | 'response'
  | 'schema'
  | 'unknown'

/**
 * Generation issue source location contract used by portable generator contracts.
 */
export interface GenerationIssueSourceLocation {
  /**
   * Artifact path retained by the portable generator contract.
   */
  artifactPath?: string | undefined

  /**
   * File path retained by the portable generator contract.
   */
  filePath?: string | undefined

  /**
   * Kind retained by the portable generator contract.
   */
  kind: GenerationIssueSourceKind

  /**
   * Choose source operationId naming when enabled, retaining collision resolution.
   */
  operationId?: string | undefined

  /**
   * Operation name retained by the portable generator contract.
   */
  operationName?: string | undefined

  /**
   * Parameter name retained by the portable generator contract.
   */
  parameterName?: string | undefined

  /**
   * Pointer retained by the portable generator contract.
   */
  pointer?: string | undefined

  /**
   * Response code retained by the portable generator contract.
   */
  responseCode?: string | number | undefined

  /**
   * Schema name retained by the portable generator contract.
   */
  schemaName?: string | undefined
}

/**
 * Generation issue contract used by portable generator contracts.
 */
export interface GenerationIssue {
  /**
   * Artifact retained by the portable generator contract.
   */
  artifact?: string | undefined

  /**
   * Blocking retained by the portable generator contract.
   */
  blocking: boolean

  /**
   * Code retained by the portable generator contract.
   */
  code: string

  /**
   * Details retained by the portable generator contract.
   */
  details?: Record<string, unknown> | undefined

  /**
   * Message retained by the portable generator contract.
   */
  message: string

  /**
   * Severity retained by the portable generator contract.
   */
  severity: GenerationIssueSeverity

  /**
   * Source location retained by the portable generator contract.
   */
  sourceLocation?: GenerationIssueSourceLocation | undefined
}
