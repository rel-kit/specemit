/**
 * Time and memory limits of the `--verify` type-check, used by
 * `verification.ts`. A fixed 30 seconds stopped the compiler on very large
 * outputs whose files were valid, so the time limit now grows with the size of
 * the generated project (30 seconds plus 4 seconds per megabyte, at most 15
 * minutes) and `SPECEMIT_VERIFY_TIMEOUT` replaces it with an exact duration
 * such as `5 minutes`. `SPECEMIT_VERIFY_MEMORY` sets the compiler's heap in
 * megabytes. Both are read once through Effect `Config` when the verifier
 * Layer is built. The failures built here say that verification did not
 * complete, which limit stopped it and how to raise it, so they cannot be
 * mistaken for a type error.
 */
import * as Config from 'effect/Config'
import * as Duration from 'effect/Duration'
import * as Effect from 'effect/Effect'
import * as Option from 'effect/Option'
import * as Schema from 'effect/Schema'
import {
  type ArtifactWorkflowError,
  workflowFailure,
} from '@specemit/sdk-generator-shared/generator/artifact-workflows/core'
import type { ArtifactFile } from '@specemit/sdk-generator-shared/generator/artifact-workflows/types'
import type {
  VerificationLimit,
  VerificationSettings,
} from './verification-limit.types'
export type * from './verification-limit.types'

/** Environment variable that replaces the scaled time limit. */
export const verifyTimeoutVariable = 'SPECEMIT_VERIFY_TIMEOUT'

/** Environment variable that sets the compiler's heap in megabytes. */
export const verifyMemoryVariable = 'SPECEMIT_VERIFY_MEMORY'

/** Time every type-check gets, whatever its size. */
const baseSeconds = 30

/** Extra time per megabyte of generated files. */
const secondsPerMegabyte = 4

/** Upper bound of the scaled limit; a configured limit may exceed it. */
const maxScaledSeconds = 15 * 60

/** Bytes in one megabyte. */
const megabyte = 1024 * 1024

/**
 * Read the verification settings from the environment.
 * @returns A lazy Effect yielding the settings; fails with `ArtifactWorkflowError` (`MCP_TYPECHECK_SETTING_INVALID`, status 400) when a variable is set to something that is not a duration or a positive whole number.
 */
export const readVerificationSettings: Effect.Effect<
  VerificationSettings,
  ArtifactWorkflowError
> = Effect.gen(function* () {
  const timeout = yield* Config.option(Config.Duration(verifyTimeoutVariable))
  const memory = yield* Config.option(
    Config.schema(
      Schema.Int.check(Schema.isGreaterThan(0)),
      verifyMemoryVariable,
    ),
  )
  return {
    timeout: Option.getOrUndefined(timeout),
    memoryMegabytes: Option.getOrUndefined(memory),
  }
}).pipe(
  Effect.mapError(() =>
    workflowFailure(
      'MCP_TYPECHECK_SETTING_INVALID',
      'verify',
      `${verifyTimeoutVariable} must be a duration such as "120 seconds" or "5 minutes", and ${verifyMemoryVariable} a positive number of megabytes such as 8192.`,
      undefined,
      400,
    ),
  ),
)

/**
 * Decide how long the compiler may run on these files.
 * @param files - Generated project files.
 * @param settings - Settings read when the Layer was built.
 * @returns The configured duration when set; otherwise 30 seconds plus 4 seconds per megabyte of files, at most 15 minutes.
 */
export const verificationLimit = (
  files: ReadonlyArray<ArtifactFile>,
  settings: VerificationSettings,
): VerificationLimit => {
  const bytes = files.reduce(
    (total, file) => total + Buffer.byteLength(file.content, 'utf8'),
    0,
  )
  const size = { files: files.length, bytes }
  if (settings.timeout !== undefined)
    return { ...size, duration: settings.timeout, source: 'configured' }
  const seconds = Math.min(
    maxScaledSeconds,
    baseSeconds + Math.ceil((bytes / megabyte) * secondsPerMegabyte),
  )
  return { ...size, duration: Duration.seconds(seconds), source: 'scaled' }
}

/**
 * Node arguments that apply the configured compiler heap.
 * @param settings - Settings read when the Layer was built.
 * @returns `--max-old-space-size=<megabytes>` when a heap is configured, otherwise nothing.
 */
export const compilerMemoryArguments = (
  settings: VerificationSettings,
): ReadonlyArray<string> =>
  settings.memoryMegabytes === undefined
    ? []
    : [`--max-old-space-size=${settings.memoryMegabytes}`]

/**
 * Describe the project a limit applied to.
 * @param limit - Limit with the project's size.
 * @returns Text such as `2116 files, 74.0 MB`.
 */
const projectSize = (limit: VerificationLimit): string =>
  `${limit.files} files, ${(limit.bytes / megabyte).toFixed(1)} MB`

/**
 * The failure of a type-check that ran out of time.
 * @param limit - Limit that was reached.
 * @returns `ArtifactWorkflowError` with code `MCP_TYPECHECK_TIMEOUT` and status 504.
 */
export const verificationTimedOut = (
  limit: VerificationLimit,
): ArtifactWorkflowError =>
  workflowFailure(
    'MCP_TYPECHECK_TIMEOUT',
    'verify',
    `Verification did not complete: the type-check was stopped after its ${Duration.format(limit.duration)} time limit (${projectSize(limit)}; limit ${limit.source === 'configured' ? `set by ${verifyTimeoutVariable}` : 'scaled to the output size'}). This is not a type error; the generated files were not checked. Set ${verifyTimeoutVariable} to a longer duration, for example "10 minutes", or run without --verify.`,
    undefined,
    504,
  )

/**
 * Whether compiler output shows that Node ran out of heap.
 * @param output - Captured stdout and stderr of the compiler.
 * @returns `true` for V8's out-of-memory abort.
 */
export const compilerRanOutOfMemory = (output: string): boolean =>
  /heap out of memory|Allocation failed - /i.test(output)

/**
 * The failure of a type-check whose compiler ran out of memory.
 * @param limit - Limit with the project's size.
 * @returns `ArtifactWorkflowError` with code `MCP_TYPECHECK_OUT_OF_MEMORY` and status 507.
 */
export const verificationOutOfMemory = (
  limit: VerificationLimit,
): ArtifactWorkflowError =>
  workflowFailure(
    'MCP_TYPECHECK_OUT_OF_MEMORY',
    'verify',
    `Verification did not complete: the TypeScript compiler ran out of memory (${projectSize(limit)}). This is not a type error; the generated files were not checked. Set ${verifyMemoryVariable} to a larger heap in megabytes, for example 8192, or run without --verify.`,
    undefined,
    507,
  )
