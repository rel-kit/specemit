import type { Model, Service } from '../openapi/common/interfaces/client'
import type { ModelMeta } from '../openapi/common/interfaces/client'
import type { OutputLanguage } from './config'
import type { GenerationIssue, GenerationIssueSourceLocation } from './issues'

/**
 * Generated artifact language contract used by portable generator contracts.
 */
export type GeneratedArtifactLanguage =
  | 'javascript'
  | 'json'
  | 'markdown'
  | 'text'
  | 'typescript'

/**
 * Generated sdk artifact kind contract used by portable generator contracts.
 */
export type GeneratedSdkArtifactKind =
  | 'declaration'
  | 'documentation'
  | 'metadata'
  | 'runtime'
  | 'source'
  | 'support'
  | 'test'

/**
 * Client export validation state contract used by portable generator contracts.
 */
export interface ClientExportValidationState {
  /**
   * Has blocking issues retained by the portable generator contract.
   */
  hasBlockingIssues: boolean

  /**
   * Missing artifacts retained by the portable generator contract.
   */
  missingArtifacts: string[]

  /**
   * Missing exports retained by the portable generator contract.
   */
  missingExports: string[]

  /**
   * Required artifacts retained by the portable generator contract.
   */
  requiredArtifacts: string[]

  /**
   * Required exports retained by the portable generator contract.
   */
  requiredExports: string[]

  /**
   * Validated retained by the portable generator contract.
   */
  validated: boolean
}

/**
 * Generated sdk artifact contract used by portable generator contracts.
 */
export interface GeneratedSdkArtifact {
  /**
   * Content retained by the portable generator contract.
   */
  content: string

  /**
   * Kind retained by the portable generator contract.
   */
  kind: GeneratedSdkArtifactKind

  /**
   * Language retained by the portable generator contract.
   */
  language: GeneratedArtifactLanguage

  /**
   * Name retained by the portable generator contract.
   */
  name: string

  /**
   * Path retained by the portable generator contract.
   */
  path: string

  /**
   * Whether this artifact belongs to the generated package rather than preview-only support.
   */
  publishable: boolean

  /**
   * Original contract pointers retained for diagnostics and documentation identity.
   */
  sourceLocations?: readonly GenerationIssueSourceLocation[] | undefined
}

/**
 * Generated file tree entry contract used by portable generator contracts.
 */
export interface GeneratedFileTreeEntry {
  /**
   * Content retained by the portable generator contract.
   */
  content: string

  /**
   * Language retained by the portable generator contract.
   */
  language: GeneratedArtifactLanguage

  /**
   * Name retained by the portable generator contract.
   */
  name: string

  /**
   * Path retained by the portable generator contract.
   */
  path: string
}

/**
 * Output language result contract used by portable generator contracts.
 */
export interface OutputLanguageResult {
  /**
   * Generation issues retained with their existing public diagnostic shape.
   */
  issues: readonly GenerationIssue[]

  /**
   * Requested retained by the portable generator contract.
   */
  requested?: unknown

  /**
   * Value retained by the portable generator contract.
   */
  value: OutputLanguage
}

/**
 * Include tests result contract used by portable generator contracts.
 */
export interface IncludeTestsResult {
  /**
   * Requested retained by the portable generator contract.
   */
  requested?: boolean | undefined

  /**
   * Value retained by the portable generator contract.
   */
  value: boolean
}

/**
 * Client contract used by portable generator contracts.
 */
export interface Client {
  /**
   * Export validation retained by the portable generator contract.
   */
  exportValidation?: ClientExportValidationState

  /**
   * Generated artifacts retained by the portable generator contract.
   */
  generatedArtifacts?: readonly GeneratedSdkArtifact[]

  /**
   * Generated file tree retained by the portable generator contract.
   */
  generatedFileTree?: readonly GeneratedFileTreeEntry[]

  /**
   * Generation options retained by the portable generator contract.
   */
  generationOptions?: {
    /**
     * Whether generated validation tests are included in the artifact manifest.
     */
    includeTests?: IncludeTestsResult

    /**
     * Emitted implementation language; JavaScript retains companion type declarations.
     */
    outputLanguage?: OutputLanguageResult
  }

  /**
   * Generation issues retained with their existing public diagnostic shape.
   */
  issues?: GenerationIssue[]

  /**
   * Models retained by the portable generator contract.
   */
  models: Model[]

  /**
   * Server retained by the portable generator contract.
   */
  server: string

  /**
   * Services retained by the portable generator contract.
   */
  services: Service[]

  /**
   * Map of generated types where type names are keys. This is used to track
   * uniquely generated types as we may want to deduplicate if there are
   * multiple definitions with the same name but different value, or if we
   * want to transform names.
   */
  types: Record<string, ModelMeta>

  /**
   * Version retained by the portable generator contract.
   */
  version: string
}
