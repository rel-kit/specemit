/**
 * Decides whether a generator builds the zip archive of its files, and builds
 * it. The Scalar and MCP generators return their files and also a stored zip
 * for programmatic callers that hand the result to a download; that zip is
 * held in memory and bounded by `artifactLimits.outputBytes` (50 MiB).
 * `ArchivePolicy` is an ambient setting with that bounded behaviour as its
 * default. A caller that only writes the files to a folder (the CLI) provides
 * `omittedArchive`, so no zip is built and no archive limit can fail the run.
 * `buildArchive` reads the policy from the calling fiber, so the caller
 * provides it around the generator call, not when a Layer is built.
 */
import * as Context from 'effect/Context'
import * as Effect from 'effect/Effect'
import { ArchiveLimitExceeded } from './archive-limits'
import { createStoredZipArchive } from './archive'
import type { ArchivePolicyValue } from './archive-policy.types'
import { workflowError, workflowFailure } from './core'
import type { ArtifactFile } from './types'
export type { ArchivePolicyValue } from './archive-policy.types'

/** Build the zip and enforce the archive limit; the default. */
export const boundedArchive: ArchivePolicyValue = { _tag: 'Bounded' }

/** Build no zip; for callers that write the files to a folder. */
export const omittedArchive: ArchivePolicyValue = { _tag: 'Omitted' }

/** Ambient archive policy; defaults to `boundedArchive`. */
export class ArchivePolicy extends Context.Reference<ArchivePolicyValue>(
  '@specemit/ArchivePolicy',
  { defaultValue: () => boundedArchive },
) {}

/**
 * Build the stored zip of a file set under the ambient `ArchivePolicy`.
 * @param files - Generated files in output order.
 * @param phase - Workflow phase reported when zip creation fails for another reason.
 * @returns A lazy Effect yielding the zip bytes, or zero bytes when the policy is `Omitted`; it fails with `ArtifactWorkflowError` code `ARCHIVE_TOO_LARGE` (phase `archive`, status 413) when the zip exceeds the limit.
 */
export const buildArchive = Effect.fn('artifact.archive')(function* (
  files: readonly ArtifactFile[],
  phase: string,
) {
  const policy = yield* ArchivePolicy
  if (policy._tag === 'Omitted') return new Uint8Array(0)
  return yield* Effect.try({
    try: () => createStoredZipArchive(files),
    catch: (cause) =>
      cause instanceof ArchiveLimitExceeded
        ? workflowFailure(
            'ARCHIVE_TOO_LARGE',
            'archive',
            cause.message,
            undefined,
            413,
          )
        : workflowError(cause, phase),
  })
})
