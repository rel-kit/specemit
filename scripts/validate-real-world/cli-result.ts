/**
 * Turns the output of one CLI process into a `StepVerdict`. A step passes
 * only when stdout holds an `ok: true` document and the process exited 0.
 * A failure document yields the CLI's tag and message plus the code and
 * pointer of its diagnostics; output that is not a document (a crash, an
 * out-of-memory abort) yields `NoJsonResult` with the end of stderr. Nothing
 * here fails: every outcome is a verdict, so one broken specification never
 * stops the run.
 */
import * as Effect from 'effect/Effect'
import * as Schema from 'effect/Schema'
import type { CommandResult } from '../verify-cli-package/command-runner.types'
import { CliDocument } from './cli-result.schemas'
import type { StepFailure, StepVerdict } from './results.types'

/** The diagnostics of either document kind. */
type Diagnostics = ReadonlyArray<{
  readonly code: string
  readonly severity: string
  readonly pointer?: string | null
}>

/** Characters of stderr kept when the CLI printed no document. */
const stderrTail = 600

/**
 * Count the warning diagnostics.
 * @param diagnostics - The document's diagnostics.
 * @returns How many have severity `warning`.
 */
const countWarnings = (diagnostics: Diagnostics): number =>
  diagnostics.filter((entry) => entry.severity === 'warning').length

/**
 * Describe a failure document.
 * @param tag - The CLI's error tag.
 * @param message - The CLI's message.
 * @param diagnostics - The failure's diagnostics; the first error names the code.
 * @returns The failure recorded for the step.
 */
const failure = (
  tag: string,
  message: string,
  diagnostics: Diagnostics,
): StepFailure => {
  const first =
    diagnostics.find((entry) => entry.severity === 'error') ?? diagnostics[0]
  const located = diagnostics.find((entry) => typeof entry.pointer === 'string')
  return {
    tag,
    code: first?.code ?? null,
    message,
    pointer: located?.pointer ?? null,
  }
}

/**
 * The verdict for output that holds no result document.
 * @param result - The finished process.
 * @returns A `NoJsonResult` failure quoting the exit status and the end of stderr.
 */
const noDocument = (result: CommandResult): StepVerdict => ({
  status: 'failed',
  warnings: 0,
  error: {
    tag: 'NoJsonResult',
    code: null,
    message: `exit ${result.code} without a JSON result: ${result.stderr.trim().slice(-stderrTail)}`,
    pointer: null,
  },
})

/**
 * Read the verdict of one finished CLI process.
 * @param result - Its exit status, stdout and stderr.
 * @returns The verdict; never fails.
 */
export const readVerdict = Effect.fn('RealWorld.readVerdict')(function* (
  result: CommandResult,
) {
  const decoded = yield* Schema.decodeUnknownEffect(CliDocument)(
    result.stdout,
  ).pipe(Effect.option)
  if (decoded._tag === 'None') return noDocument(result)
  const document = decoded.value
  if (!document.ok) {
    const diagnostics = document.error.diagnostics ?? []
    return {
      status: 'failed',
      warnings: countWarnings(diagnostics),
      error: failure(document.error.tag, document.error.message, diagnostics),
    } satisfies StepVerdict
  }
  const warnings = countWarnings(document.result.diagnostics ?? [])
  if (result.code === 0)
    return { status: 'ok', warnings, error: null } satisfies StepVerdict
  return {
    status: 'failed',
    warnings,
    error: failure('NonZeroExit', `exit ${result.code} after an ok result`, []),
  } satisfies StepVerdict
})
