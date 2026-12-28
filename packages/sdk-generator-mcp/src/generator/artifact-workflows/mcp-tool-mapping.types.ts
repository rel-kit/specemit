/**
 * Types of `mcp-tool-mapping.ts`: what the mapping step receives, the policy
 * that decides between skipping and failing, and what it hands to the rest of
 * MCP generation.
 */
import type { AuthMapping } from '@specemit/sdk-generator-shared/generator/artifact-workflows/mcp-options'
import type {
  ArtifactDiagnostic,
  CanonicalOpenApi,
  ContractOperation,
  JsonObject,
} from '@specemit/sdk-generator-shared/generator/artifact-workflows/types'

/** When an unmappable operation fails the run instead of being skipped. */
export type ToolMappingPolicy = {
  /** Fail on the first operation that cannot become a tool (`--strict`). */
  readonly strict: boolean
  /** Operation ids, keys or original ids the caller selected by name; these are never skipped silently. */
  readonly explicitOperationIds: ReadonlyArray<string>
}

/** Input of the mapping step. */
export type ToolMappingInput<Model> = {
  /** Canonical contract the operations belong to; its security schemes define the credentials. */
  readonly canonical: CanonicalOpenApi
  /** Contract document, used to resolve parameter schema references. */
  readonly document: JsonObject
  /** Selected operations in contract order. */
  readonly operations: ReadonlyArray<ContractOperation>
  /** Skip-or-fail policy. */
  readonly policy: ToolMappingPolicy
  /**
   * Build the tool model of one operation.
   * @param operation - Operation with adapted parameters.
   * @param auth - Credential mappings of the whole selection.
   * @returns The model; throws `ArtifactWorkflowError` with phase `mcp-schema` when the operation has no faithful tool mapping.
   */
  readonly toModel: (
    operation: ContractOperation,
    auth: ReadonlyArray<AuthMapping>,
  ) => Model
}

/** One operation that became a tool. */
export type MappedTool<Model> = {
  /** The operation with adapted parameters; generate from this, not from the selection. */
  readonly operation: ContractOperation
  /** Its tool model. */
  readonly model: Model
}

/** One operation left out of the server. */
export type SkippedOperation = {
  /** Operation id from the canonical contract. */
  readonly operationId: string
  /** HTTP method in upper case. */
  readonly method: string
  /** Path template. */
  readonly path: string
  /** JSON Pointer of the operation in the source contract. */
  readonly pointer: string
  /** Stable code of the reason, such as `MCP_RESPONSE_MEDIA_TYPE_UNSUPPORTED`. */
  readonly code: string
  /** Explanation of the reason; holds no request data. */
  readonly message: string
}

/** Outcome of mapping one operation: a tool with its adaptation diagnostics, or the reason it was skipped. */
export type ToolMappingOutcome<Model> =
  | {
      /** The operation became a tool. */
      readonly kind: 'mapped'
      /** The tool. */
      readonly tool: MappedTool<Model>
      /** Diagnostics of the parameter adaptation. */
      readonly diagnostics: ReadonlyArray<ArtifactDiagnostic>
    }
  | {
      /** The operation was left out. */
      readonly kind: 'skipped'
      /** Why. */
      readonly skipped: SkippedOperation
    }

/** Result of the mapping step. */
export type ToolMapping<Model> = {
  /** Credential mappings of the operations that became tools. */
  readonly auth: AuthMapping[]
  /** Tools in contract order; never empty. */
  readonly tools: ReadonlyArray<MappedTool<Model>>
  /** Operations left out, in contract order. */
  readonly skipped: ReadonlyArray<SkippedOperation>
  /** Adaptation diagnostics of the tools, then one warning per skipped operation. */
  readonly diagnostics: ReadonlyArray<ArtifactDiagnostic>
}
