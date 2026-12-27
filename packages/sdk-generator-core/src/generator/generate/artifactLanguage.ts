import type { ArtifactLanguageDetection } from './artifactLanguage.types'
export type { ArtifactLanguageDetection } from './artifactLanguage.types'
import path from 'node:path'

import type { GeneratedArtifactLanguage } from '@specemit/sdk-generator-shared/types/client'
import type { GenerationIssue } from '@specemit/sdk-generator-shared/types/issues'
import { createArtifactLanguageFallbackIssue } from '@specemit/sdk-generator-shared/generator/generate/issues'

/**
 * Detect artifact language for SDK generation.
 * @param artifactPath - Relative artifact path used for manifest identity and lookup.
 * @returns The `ArtifactLanguageDetection` result.
 */
export const detectArtifactLanguage = (
  artifactPath: string,
): ArtifactLanguageDetection => {
  const normalizedPath = artifactPath.replace(/\\/g, '/')

  if (normalizedPath.endsWith('.d.ts') || normalizedPath.endsWith('.ts')) {
    return { issues: [], language: 'typescript' }
  }

  if (normalizedPath.endsWith('.js')) {
    return { issues: [], language: 'javascript' }
  }

  if (normalizedPath.endsWith('.json')) {
    return { issues: [], language: 'json' }
  }

  if (normalizedPath.endsWith('.md') || normalizedPath.endsWith('.mdx')) {
    return { issues: [], language: 'markdown' }
  }

  return {
    issues: [
      createArtifactLanguageFallbackIssue({
        artifactPath: normalizedPath,
        extension: path.extname(normalizedPath),
      }),
    ],
    language: 'text',
  }
}
