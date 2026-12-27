import type { VerificationServiceShape } from './verification.service.types'
export type { VerificationServiceShape } from './verification.service.types'
import * as Context from 'effect/Context'
import type * as Effect from 'effect/Effect'
import type { ArtifactFile } from './generator/artifact-workflows/types'
import type { ArtifactWorkflowError } from './generator/artifact-workflows/core'

/** Capability port that keeps Scalar independent of the core compiler implementation.
 * @see [Typechecked composition and test-Layer examples](../../sdk-generator/examples/composition.ts)
 */
export class VerificationService extends Context.Service<
  VerificationService,
  VerificationServiceShape
>()('@specemit/VerificationService') {}
