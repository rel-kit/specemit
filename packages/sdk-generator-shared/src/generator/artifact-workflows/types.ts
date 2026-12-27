import type {
  JsonObject,
  SpecificationInput,
  SpecificationFormat,
  ArtifactDiagnostic,
  ContractOperation,
  CanonicalOpenApi,
  ArtifactFile,
  ArtifactProjectReference,
  ArtifactManifest,
} from './types.types'
export type {
  JsonObject,
  SpecificationInput,
  SpecificationFormat,
  ArtifactDiagnostic,
  ContractOperation,
  CanonicalOpenApi,
  ArtifactFile,
  ArtifactProjectReference,
  ArtifactManifest,
} from './types.types'

/**
 * Artifact limits used by portable generator contracts.
 */
export const artifactLimits = {
  uploadBytes: 50 * 1024 * 1024,
  synchronousInputBytes: 10 * 1024 * 1024,
  nesting: 128,
  referenceDepth: 64,
  nodes: 1_000_000,
  paths: 50_000,
  operations: 50_000,
  schemas: 50_000,
  tools: 500,
  synchronousTools: 100,
  files: 10_000,
  outputBytes: 50 * 1024 * 1024,
} as const
