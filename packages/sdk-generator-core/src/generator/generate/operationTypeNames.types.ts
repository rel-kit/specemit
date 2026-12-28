/**
 * Types for `operationTypeNames.ts`, the single owner of the public type names
 * the SDK exports for an operation. Every emitter that declares, imports or
 * validates these names reads one `OperationTypeNames` value, so a declaration
 * and its imports cannot disagree.
 */
import type { Operation } from '../../openapi/index'

/** The part of an operation that identifies it and seeds its type names. */
export type NamedOperation = Pick<Operation, 'method' | 'name' | 'path'>

/** Public type names of one operation, unique across the generated SDK. */
export interface OperationTypeNames {
  /** Exported alias of the operation's validated input, for example `GetPetInput`. */
  readonly input: string

  /** Exported alias of the operation's decoded response, for example `GetPetResponse`. */
  readonly response: string
}

/** Allocation state of one parsed client. */
export interface OperationTypeNameRegistry {
  /** Allocated names keyed by `METHOD path`, the operation's identity. */
  readonly byOperation: Map<string, OperationTypeNames>

  /** Names that are already taken: schema types, fixed barrel exports and allocated names. */
  readonly taken: Set<string>
}
