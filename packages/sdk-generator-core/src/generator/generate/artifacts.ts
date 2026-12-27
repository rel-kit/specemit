import type {
  GeneratedSdkArtifactInput,
  GeneratedArtifactManifest,
  UploadPreviewArtifactKind,
  UploadPreviewArtifact,
  UploadPreviewArtifactOptions,
} from './artifacts.types'
export type {
  GeneratedSdkArtifactInput,
  GeneratedArtifactManifest,
  UploadPreviewArtifactKind,
  UploadPreviewArtifact,
  UploadPreviewArtifactOptions,
} from './artifacts.types'
import path from 'node:path'
import { createHash } from 'node:crypto'

import type {
  GeneratedFileTreeEntry,
  GeneratedSdkArtifact,
  GeneratedSdkArtifactKind,
} from '@specemit/sdk-generator-shared/types/client'
import type {
  GenerationIssue,
  GenerationIssueSourceLocation,
} from '@specemit/sdk-generator-shared/types/issues'
import { detectArtifactLanguage } from './artifactLanguage'
import {
  createArtifactCollisionIssue,
  createDocsPathCollisionIssue,
} from '@specemit/sdk-generator-shared/generator/generate/issues'

/**
 * Normalize sdk relative path according to the SDK generation contract.
 * @param artifactPath - Relative artifact path used for manifest identity and lookup.
 * @returns The `string` result.
 */
const normalizeSdkRelativePath = (artifactPath: string): string =>
  path.posix
    .normalize(artifactPath.replace(/\\/g, '/'))
    .replace(/^(\.\/*)+/, '')
    .replace(/^\/+/, '')

/**
 * Hash artifact content for SDK generation.
 * @param content - Exact text or bytes consumed by this boundary.
 * @returns The `string` result.
 */
const hashArtifactContent = (content: string): string =>
  createHash('sha256').update(content).digest('hex')

/**
 * Upload preview kind from generated kind for SDK generation.
 * @param kind - Discriminator selecting the representation or validation branch.
 * @returns The `UploadPreviewArtifactKind` result.
 */
const uploadPreviewKindFromGeneratedKind = (
  kind: GeneratedSdkArtifactKind,
): UploadPreviewArtifactKind => {
  if (kind === 'documentation') {
    return 'docs'
  }

  if (kind === 'metadata') {
    return 'metadata'
  }

  return 'sdk'
}

/**
 * Unique sorted operation ids for SDK generation.
 * @param operationIds - Source operation identifiers retained for diagnostics and provenance.
 * @returns The `string[]` result.
 */
const uniqueSortedOperationIds = (
  operationIds: readonly string[] | undefined,
): string[] =>
  [...new Set(operationIds ?? [])].sort((left, right) =>
    left.localeCompare(right),
  )

/**
 * Build generated sdk artifact while retaining the SDK generation conventions.
 * @param input - Input accepted by this domain boundary; normalization and validation follow the declared contract.
 * @returns The `{ artifact: GeneratedSdkArtifact; issues: readonly GenerationIssue[]; }` result.
 */
const createGeneratedSdkArtifact = (
  input: GeneratedSdkArtifactInput,
): {
  /**
   * Artifact retained by the SDK generation contract.
   */
  artifact: GeneratedSdkArtifact

  /**
   * Generation issues retained with their existing public diagnostic shape.
   */
  issues: readonly GenerationIssue[]
} => {
  const normalizedPath = normalizeSdkRelativePath(input.path)
  const detection = input.language
    ? { issues: [], language: input.language }
    : detectArtifactLanguage(normalizedPath)

  return {
    artifact: {
      content: input.content,
      kind: input.kind,
      language: detection.language,
      name: path.posix.basename(normalizedPath),
      path: normalizedPath,
      publishable: input.publishable ?? true,
      sourceLocations: input.sourceLocations,
    },
    issues: detection.issues,
  }
}

/**
 * To generated file tree for SDK generation.
 * @param artifacts - Rendered artifacts whose paths, languages and content determine downstream metadata.
 * @returns The `GeneratedFileTreeEntry[]` result.
 */
const toGeneratedFileTree = (
  artifacts: readonly GeneratedSdkArtifact[],
): GeneratedFileTreeEntry[] =>
  artifacts.map(({ content, language, name, path: artifactPath }) => ({
    content,
    language,
    name,
    path: artifactPath,
  }))

/**
 * Build artifact manifest for SDK generation.
 * @param inputs - Inputs supplied to this operation under its declared contract.
 * @returns The `GeneratedArtifactManifest` result.
 */
export const buildArtifactManifest = (
  inputs: readonly GeneratedSdkArtifactInput[],
): GeneratedArtifactManifest => {
  const artifactsByPath = new Map<string, GeneratedSdkArtifact>()
  const issues: GenerationIssue[] = []

  inputs.forEach((input) => {
    const { artifact, issues: artifactIssues } =
      createGeneratedSdkArtifact(input)
    issues.push(...artifactIssues)

    const existingArtifact = artifactsByPath.get(artifact.path)
    if (existingArtifact) {
      const createCollisionIssue =
        existingArtifact.kind === 'documentation' ||
        artifact.kind === 'documentation'
          ? createDocsPathCollisionIssue
          : createArtifactCollisionIssue

      issues.push(
        createCollisionIssue({
          artifactPath: artifact.path,
          collidingPaths: [existingArtifact.path, input.path],
        }),
      )
      return
    }

    artifactsByPath.set(artifact.path, artifact)
  })

  /**
   * Artifacts for SDK generation.
   */
  const artifacts = [...artifactsByPath.values()]
    .sort((left, right) => left.path.localeCompare(right.path))
    .map((artifact) => Object.freeze(artifact))

  return Object.freeze({
    artifacts: Object.freeze(artifacts),
    fileTree: Object.freeze(
      toGeneratedFileTree(artifacts).map((entry) => Object.freeze(entry)),
    ),
    issues: Object.freeze(issues),
  })
}

/**
 * Build upload preview artifacts while retaining the SDK generation conventions.
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns The `UploadPreviewArtifact[]` result.
 */
export const createUploadPreviewArtifacts = ({
  artifacts,
  sourceOperationIdsByPath,
}: UploadPreviewArtifactOptions): UploadPreviewArtifact[] =>
  [...artifacts]
    .filter((artifact) => artifact.content.trim().length > 0)
    .sort((left, right) => left.path.localeCompare(right.path))
    .map((artifact) => ({
      content: artifact.content,
      hash: hashArtifactContent(artifact.content),
      kind: uploadPreviewKindFromGeneratedKind(artifact.kind),
      language: artifact.language,
      name: artifact.name,
      path: artifact.path,
      sourceOperationIds: uniqueSortedOperationIds(
        sourceOperationIdsByPath?.get(artifact.path) ??
          artifact.sourceLocations?.flatMap((location) =>
            location.operationId ? [location.operationId] : [],
          ),
      ),
    }))
