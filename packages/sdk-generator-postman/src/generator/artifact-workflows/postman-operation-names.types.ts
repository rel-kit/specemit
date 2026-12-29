/**
 * Types for `postman-operation-names.ts`, which proposes an `operationId` for
 * each operation of a contract inferred from a Postman collection.
 */
import type { JsonObject } from '@specemit/sdk-generator-shared/generator/artifact-workflows/types'

/** An operation without an `operationId` and the identifier proposed for it. */
export type NamedCandidate = {
  /** Operation Object of the inferred document. */
  readonly operation: JsonObject

  /** Proposed identifier, or `undefined` when the operation has no usable name. */
  readonly identifier: string | undefined
}
