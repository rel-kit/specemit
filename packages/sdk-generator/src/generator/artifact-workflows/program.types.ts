import type * as Effect from 'effect/Effect'

import type {
  ArtifactManifest,
  ArtifactDiagnostic,
  ArtifactFile,
  JsonObject,
} from './types'

import type { artifactProgram } from './program'

/**
 * Workflow artifact contract used by SDK generation.
 */
export type WorkflowArtifact = {
  /**
   * Kind retained by the SDK generation contract.
   */
  kind: 'artifact'

  /**
   * Filename retained by the SDK generation contract.
   */
  filename: string

  /**
   * HTTP content type associated with the downloadable generated artifact.
   */
  mediaType: string

  /**
   * Canonical json retained by the SDK generation contract.
   */
  canonicalJson: string

  /**
   * Changes retained by the SDK generation contract.
   */
  changes?: readonly import('./postman').CollectionChange[]

  /**
   * Files retained by the SDK generation contract.
   */
  files: readonly ArtifactFile[]

  /**
   * Deterministic artifact metadata containing file digests and generator provenance.
   */
  manifest: ArtifactManifest

  /**
   * Ordered contract diagnostics with stable codes, severity and source attribution.
   */
  diagnostics: readonly ArtifactDiagnostic[]

  /**
   * Base64 ZIP bytes returned at the existing worker and product API boundary.
   */
  archiveBase64?: string

  /**
   * Collection retained by the SDK generation contract.
   */
  collection?: JsonObject

  /**
   * Document retained by the SDK generation contract.
   */
  document?: JsonObject

  /**
   * Json retained by the SDK generation contract.
   */
  json?: string

  /**
   * Yaml retained by the SDK generation contract.
   */
  yaml?: string

  /**
   * Authentication retained by the SDK generation contract.
   */
  authentication?: readonly {
    /**
     * Scheme retained by the SDK generation contract.
     */
    scheme: string

    /**
     * Environment retained by the SDK generation contract.
     */
    environment: string[]
  }[]

  /**
   * Runtime definition retained by the SDK generation contract.
   */
  runtimeDefinition?: import('./mcp-runtime').McpRuntimeDefinition
}

/**
 * Artifact workflow result contract used by SDK generation.
 */
export type ArtifactWorkflowResult = Effect.Success<
  ReturnType<typeof artifactProgram>
>
