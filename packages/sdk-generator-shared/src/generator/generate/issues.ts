import type { GenerationIssue } from '../../types/issues'

/**
 * Build artifact collision issue while retaining the portable generator contracts conventions.
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns The `GenerationIssue` result.
 */
export const createArtifactCollisionIssue = ({
  artifactPath,
  collidingPaths,
}: {
  /**
   * Artifact path retained by the portable generator contract.
   */
  artifactPath: string

  /**
   * Colliding paths retained by the portable generator contract.
   */
  collidingPaths?: readonly string[]
}): GenerationIssue => ({
  artifact: artifactPath,
  blocking: true,
  code: 'generated-artifact-path-collision',
  details: collidingPaths?.length ? { collidingPaths } : undefined,
  message: `Generated artifact path "${artifactPath}" collides with another artifact. Adjust generation options or source names so every SDK-relative artifact path is unique.`,
  severity: 'error',
  sourceLocation: {
    artifactPath,
    kind: 'artifact',
  },
})

/**
 * Build docs path collision issue while retaining the portable generator contracts conventions.
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns The `GenerationIssue` result.
 */
export const createDocsPathCollisionIssue = ({
  artifactPath,
  collidingPaths,
}: {
  /**
   * Artifact path retained by the portable generator contract.
   */
  artifactPath: string

  /**
   * Colliding paths retained by the portable generator contract.
   */
  collidingPaths?: readonly string[]
}): GenerationIssue => ({
  artifact: artifactPath,
  blocking: true,
  code: 'generated-docs-path-collision',
  details: collidingPaths?.length ? { collidingPaths } : undefined,
  message: `Generated documentation path "${artifactPath}" collides with another artifact. Adjust source tags or operation IDs so every docs artifact path is unique.`,
  severity: 'error',
  sourceLocation: {
    artifactPath,
    kind: 'artifact',
  },
})

/**
 * Build unsupported output language issue while retaining the portable generator contracts conventions.
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns The `GenerationIssue` result.
 */
export const createUnsupportedOutputLanguageIssue = ({
  value,
}: {
  /**
   * Value retained by the portable generator contract.
   */
  value: unknown
}): GenerationIssue => ({
  blocking: true,
  code: 'unsupported-output-language',
  details: { value },
  message: `Unsupported output language "${String(value)}". Use "typescript" or "javascript".`,
  severity: 'error',
  sourceLocation: {
    kind: 'config',
    pointer: '/outputLanguage',
  },
})

/**
 * Build docs publish conflict issue while retaining the portable generator contracts conventions.
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns The `GenerationIssue` result.
 */
export const createDocsPublishConflictIssue = ({
  field,
  message,
}: {
  /**
   * Field retained by the portable generator contract.
   */
  field: string

  /**
   * Message retained by the portable generator contract.
   */
  message?: string
}): GenerationIssue => ({
  artifact: 'package.json',
  blocking: true,
  code: 'docs-publish-metadata-conflict',
  message:
    message ??
    `Package metadata field "${field}" conflicts with excluding generated docs from the default publishable file set.`,
  severity: 'error',
  sourceLocation: {
    artifactPath: 'package.json',
    kind: 'artifact',
    pointer: `/package/${field}`,
  },
})

/**
 * Build missing java script declarations issue while retaining the portable generator contracts conventions.
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns The `GenerationIssue` result.
 */
export const createMissingJavaScriptDeclarationsIssue = ({
  artifactPath,
}: {
  /**
   * Artifact path retained by the portable generator contract.
   */
  artifactPath: string
}): GenerationIssue => ({
  artifact: artifactPath,
  blocking: true,
  code: 'missing-javascript-declarations',
  message: `JavaScript output requires TypeScript declarations, but declaration artifact "${artifactPath}" was not generated.`,
  severity: 'error',
  sourceLocation: {
    artifactPath,
    kind: 'artifact',
  },
})

/**
 * Build artifact language fallback issue while retaining the portable generator contracts conventions.
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns The `GenerationIssue` result.
 */
export const createArtifactLanguageFallbackIssue = ({
  artifactPath,
  extension,
}: {
  /**
   * Artifact path retained by the portable generator contract.
   */
  artifactPath: string

  /**
   * Extension retained by the portable generator contract.
   */
  extension: string
}): GenerationIssue => ({
  artifact: artifactPath,
  blocking: false,
  code: 'artifact-language-fallback',
  details: { extension },
  message: `Generated artifact "${artifactPath}" uses an unsupported preview language extension and will be reported as plain text.`,
  severity: 'warning',
  sourceLocation: {
    artifactPath,
    kind: 'artifact',
  },
})
