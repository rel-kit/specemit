import type { GeneratedArtifactLanguage } from '@specemit/sdk-generator-shared/types/client'
import type { GenerationIssue } from '@specemit/sdk-generator-shared/types/issues'

/**
 * Artifact language detection contract used by SDK generation.
 */
export interface ArtifactLanguageDetection {
  /**
   * Generation issues retained with their existing public diagnostic shape.
   */
  issues: GenerationIssue[]

  /**
   * Language retained by the SDK generation contract.
   */
  language: GeneratedArtifactLanguage
}
