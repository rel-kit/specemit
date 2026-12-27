import type {
  CanonicalModelSchema,
  DiagnosticSchema,
  ContractOperationSchema,
} from './canonical.schemas'

/** Internal canonical contract derived from its executable Effect schema. */
export type CanonicalModel = typeof CanonicalModelSchema.Type

/** Internal diagnostic derived from validation rather than a duplicated shape. */
export type InternalDiagnostic = typeof DiagnosticSchema.Type

/** Internal operation projection decoded by the shared canonical schema. */
export type InternalOperation = typeof ContractOperationSchema.Type
