/**
 * Types of `mcp-parameter-adaptation.ts`: an operation after its parameters
 * were prepared for tool generation, with the diagnostics of each change.
 */
import type { AuthMapping } from '@specemit/sdk-generator-shared/generator/artifact-workflows/mcp-options'
import type {
  ArtifactDiagnostic,
  ContractOperation,
  JsonObject,
} from '@specemit/sdk-generator-shared/generator/artifact-workflows/types'

/** What the adaptation needs beside the operation. */
export type AdaptationContext = {
  /** Credential mappings; parameters they own are not tool input and are left alone. */
  readonly auth: ReadonlyArray<AuthMapping>
  /** Contract document, used to resolve parameter schema references. */
  readonly document: JsonObject
  /** Leave an optional parameter with no supported serialization out of the tool; `false` in strict runs, where the operation fails instead. */
  readonly omitUnsupported: boolean
}

/** One operation ready for the tool schema builder. */
export type AdaptedOperation = {
  /** The operation to generate from; the input object itself when nothing changed. */
  readonly operation: ContractOperation
  /** A warning per omitted or synthesized parameter and a note per renamed parameter. */
  readonly diagnostics: ReadonlyArray<ArtifactDiagnostic>
}
