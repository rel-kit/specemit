import type path from 'node:path'

import type {
  GeneratedFileTreeEntry,
  GeneratedSdkArtifact,
  GeneratedSdkArtifactKind,
} from '@specemit/sdk-generator-shared/types/client'
import type {
  GenerationIssue,
  GenerationIssueSourceLocation,
} from '@specemit/sdk-generator-shared/types/issues'

/**
 * Generated sdk artifact input contract used by SDK generation.
 */
export interface GeneratedSdkArtifactInput {
  /**
   * Content retained by the SDK generation contract.
   */
  content: string

  /**
   * Kind retained by the SDK generation contract.
   */
  kind: GeneratedSdkArtifactKind

  /**
   * Language retained by the SDK generation contract.
   */
  language?: GeneratedSdkArtifact['language'] | undefined

  /**
   * Path retained by the SDK generation contract.
   */
  path: string

  /**
   * Whether this artifact belongs to the generated package rather than preview-only support.
   */
  publishable?: boolean | undefined

  /**
   * Original contract pointers retained for diagnostics and documentation identity.
   */
  sourceLocations?: readonly GenerationIssueSourceLocation[] | undefined
}

/**
 * Generated artifact manifest contract used by SDK generation.
 */
export interface GeneratedArtifactManifest {
  /**
   * Artifacts retained by the SDK generation contract.
   */
  artifacts: readonly GeneratedSdkArtifact[]

  /**
   * File tree retained by the SDK generation contract.
   */
  fileTree: readonly GeneratedFileTreeEntry[]

  /**
   * Generation issues retained with their existing public diagnostic shape.
   */
  issues: readonly GenerationIssue[]
}

/**
 * Upload preview artifact kind contract used by SDK generation.
 */
export type UploadPreviewArtifactKind = 'docs' | 'metadata' | 'sdk'

/**
 * Upload preview artifact contract used by SDK generation.
 */
export interface UploadPreviewArtifact {
  /**
   * Content retained by the SDK generation contract.
   */
  content: string

  /**
   * Hash retained by the SDK generation contract.
   */
  hash: string

  /**
   * Kind retained by the SDK generation contract.
   */
  kind: UploadPreviewArtifactKind

  /**
   * Language retained by the SDK generation contract.
   */
  language: string

  /**
   * Name retained by the SDK generation contract.
   */
  name: string

  /**
   * Path retained by the SDK generation contract.
   */
  path: string

  /**
   * Source operation ids retained by the SDK generation contract.
   */
  sourceOperationIds: string[]
}

/**
 * Upload preview artifact options contract used by SDK generation.
 */
export interface UploadPreviewArtifactOptions {
  /**
   * Artifacts retained by the SDK generation contract.
   */
  artifacts: readonly GeneratedSdkArtifact[]

  /**
   * Source operation ids by path retained by the SDK generation contract.
   */
  sourceOperationIdsByPath?: ReadonlyMap<string, readonly string[]> | undefined
}
