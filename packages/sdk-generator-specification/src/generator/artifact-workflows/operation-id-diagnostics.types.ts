/**
 * Types of `operation-id-diagnostics.ts`, which reports the operations whose
 * generator identifier differs from the `operationId` the author wrote.
 */

/** One operation that received another identifier than its source `operationId`. */
export interface OperationIdAssignment {
  /** HTTP method in lower case, as the contract writes it. */
  readonly method: string

  /** Path template of the operation. */
  readonly path: string

  /** JSON Pointer of the operation in the canonical document. */
  readonly pointer: string

  /** Identifier the generators use. */
  readonly operationId: string

  /** The `operationId` the author wrote; absent when the operation has none. */
  readonly sourceId?: string
}
