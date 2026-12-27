/**
 * Json object contract used by portable generator contracts.
 */
export type JsonObject = Record<string, unknown>

/**
 * Specification input contract used by portable generator contracts.
 */
export type SpecificationInput = {
  /**
   * Content retained by the portable generator contract.
   */
  readonly content: string | Uint8Array

  /**
   * Filename retained by the portable generator contract.
   */
  readonly filename?: string
}

/**
 * Specification format contract used by portable generator contracts.
 */
export type SpecificationFormat =
  | 'openapi-json'
  | 'openapi-yaml'
  | 'swagger-json'
  | 'swagger-yaml'
  | 'postman-collection'

/**
 * Artifact diagnostic contract used by portable generator contracts.
 */
export type ArtifactDiagnostic = {
  /**
   * Code retained by the portable generator contract.
   */
  readonly code: string

  /**
   * Severity retained by the portable generator contract.
   */
  readonly severity: 'info' | 'warning' | 'error'

  /**
   * Current workflow stage used for progress, attribution and duration accounting.
   */
  readonly phase: string

  /**
   * Message retained by the portable generator contract.
   */
  readonly message: string

  /**
   * Pointer retained by the portable generator contract.
   */
  readonly pointer?: string | undefined

  /**
   * Choose source operationId naming when enabled, retaining collision resolution.
   */
  readonly operationId?: string | undefined

  /**
   * Inferred retained by the portable generator contract.
   */
  readonly inferred?: boolean | undefined

  /**
   * Dropped retained by the portable generator contract.
   */
  readonly dropped?: boolean | undefined
}

/**
 * Contract operation contract used by portable generator contracts.
 */
export type ContractOperation = {
  /**
   * Key retained by the portable generator contract.
   */
  readonly key: string

  /**
   * Choose source operationId naming when enabled, retaining collision resolution.
   */
  readonly operationId: string

  /**
   * Original operation id retained by the portable generator contract.
   */
  readonly originalOperationId?: string | undefined

  /**
   * Method retained by the portable generator contract.
   */
  readonly method: string

  /**
   * Path retained by the portable generator contract.
   */
  readonly path: string

  /**
   * Pointer retained by the portable generator contract.
   */
  readonly pointer: string

  /**
   * Tags retained by the portable generator contract.
   */
  readonly tags: readonly string[]

  /**
   * Parameters retained by the portable generator contract.
   */
  readonly parameters: readonly JsonObject[]

  /**
   * Request body retained by the portable generator contract.
   */
  readonly requestBody?: JsonObject | undefined

  /**
   * Responses retained by the portable generator contract.
   */
  readonly responses: JsonObject

  /**
   * Security retained by the portable generator contract.
   */
  readonly security: readonly Record<string, readonly string[]>[]

  /**
   * Servers retained by the portable generator contract.
   */
  readonly servers: readonly JsonObject[]

  /**
   * Operation retained by the portable generator contract.
   */
  readonly operation: JsonObject
}

/**
 * Canonical open api contract used by portable generator contracts.
 */
export type CanonicalOpenApi = {
  /**
   * Document retained by the portable generator contract.
   */
  readonly document: JsonObject

  /**
   * Exact uploaded source retained without normalization for source identity.
   */
  readonly originalSource: string

  /**
   * Source format retained by the portable generator contract.
   */
  readonly sourceFormat: SpecificationFormat

  /**
   * Source version retained by the portable generator contract.
   */
  readonly sourceVersion: string

  /**
   * SHA-256 of the exact original UTF-8 source bytes.
   */
  readonly rawSha256: string

  /**
   * SHA-256 of the deterministic canonical document serialization.
   */
  readonly canonicalSha256: string

  /**
   * Operations retained by the portable generator contract.
   */
  readonly operations: readonly ContractOperation[]

  /**
   * Schema count retained by the portable generator contract.
   */
  readonly schemaCount: number

  /**
   * Webhook count retained by the portable generator contract.
   */
  readonly webhookCount: number

  /**
   * Ordered contract diagnostics with stable codes, severity and source attribution.
   */
  readonly diagnostics: readonly ArtifactDiagnostic[]

  /**
   * Provenance retained by the portable generator contract.
   */
  readonly provenance: {
    /**
     * Source pointers retained by the portable generator contract.
     */
    readonly sourcePointers?:
      | readonly {
          /**
           * Pointer retained by the portable generator contract.
           */
          readonly pointer: string

          /**
           * Method retained by the portable generator contract.
           */
          readonly method: string

          /**
           * Path retained by the portable generator contract.
           */
          readonly path: string
        }[]
      | undefined

    /**
     * Trust retained by the portable generator contract.
     */
    readonly trust: 'user_uploaded'

    /**
     * Contract completeness retained by the portable generator contract.
     */
    readonly contractCompleteness: 'declared' | 'inferred'
  }
}

/**
 * Artifact file contract used by portable generator contracts.
 */
export type ArtifactFile = {
  /**
   * Path retained by the portable generator contract.
   */
  readonly path: string

  /**
   * Content retained by the portable generator contract.
   */
  readonly content: string
}

/**
 * Artifact project reference contract used by portable generator contracts.
 */
export type ArtifactProjectReference = {
  /**
   * Project id retained by the portable generator contract.
   */
  readonly projectId: string

  /**
   * Revision id retained by the portable generator contract.
   */
  readonly revisionId: string
}

/**
 * Artifact manifest contract used by portable generator contracts.
 */
export type ArtifactManifest = {
  /**
   * Schema version retained by the portable generator contract.
   */
  readonly schemaVersion: 1

  /**
   * Artifact id retained by the portable generator contract.
   */
  readonly artifactId: string

  /**
   * Artifact type retained by the portable generator contract.
   */
  readonly artifactType:
    | 'openapi'
    | 'postman'
    | 'mcp-server'
    | 'postman-sync'
    | 'scalar-reference'

  /**
   * Created at retained by the portable generator contract.
   */
  readonly createdAt: string

  /**
   * Authorized immutable project revision attached to generated provenance.
   */
  readonly projectReference?: ArtifactProjectReference | undefined

  /**
   * Source retained by the portable generator contract.
   */
  readonly source: Pick<
    CanonicalOpenApi,
    | 'sourceFormat'
    | 'sourceVersion'
    | 'rawSha256'
    | 'canonicalSha256'
    | 'provenance'
  >

  /**
   * Generator retained by the portable generator contract.
   */
  readonly generator: {
    /**
     * Name retained by the portable generator contract.
     */
    readonly name: string

    /**
     * Version retained by the portable generator contract.
     */
    readonly version: string

    /**
     * Template version retained by the portable generator contract.
     */
    readonly templateVersion: string

    /**
     * Dependencies retained by the portable generator contract.
     */
    readonly dependencies: Readonly<Record<string, string>>
  }

  /**
   * Options retained by the portable generator contract.
   */
  readonly options: JsonObject

  /**
   * Operation count retained by the portable generator contract.
   */
  readonly operationCount: number

  /**
   * Included operation ids retained by the portable generator contract.
   */
  readonly includedOperationIds: readonly string[]

  /**
   * Excluded operation ids retained by the portable generator contract.
   */
  readonly excludedOperationIds: readonly string[]

  /**
   * Ordered contract diagnostics with stable codes, severity and source attribution.
   */
  readonly diagnostics: readonly ArtifactDiagnostic[]

  /**
   * Files retained by the portable generator contract.
   */
  readonly files: readonly {
    /**
     * Path retained by the portable generator contract.
     */
    readonly path: string

    /**
     * Sha256 retained by the portable generator contract.
     */
    readonly sha256: string

    /**
     * Size retained by the portable generator contract.
     */
    readonly size: number
  }[]
}
