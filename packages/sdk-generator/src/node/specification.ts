/** Compatibility exports delegate to their owning domain without adding execution or instrumentation. */
export {
  canonicalizeSpecification,
  SpecificationService,
} from '../generator/artifact-workflows/specification'
export { ArtifactWorkflowError } from '../generator/artifact-workflows/core'
export { createCanonicalDocumentation } from '../generator/artifact-workflows/documentation'
export type {
  CanonicalOpenApi,
  SpecificationInput,
  ArtifactDiagnostic,
} from '../generator/artifact-workflows/types'
