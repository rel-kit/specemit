/**
 * Tests how the CLI's `--json` output becomes a step verdict: a success
 * document (with its warning count), a failure document (tag, first error
 * code, message, pointer), an `ok` document from a process that still exited
 * non-zero, and output that is no document at all. Also covers the outcome of
 * a process that never exited (timeout, start failure). Pure; no process runs.
 */
import { describe, expect, test } from 'bun:test'
import * as Effect from 'effect/Effect'
import { readVerdict } from '../../scripts/validate-real-world/cli-result'
import { failedToRun } from '../../scripts/validate-real-world/specemit-cli.outcome'
import { CommandFailed } from '../../scripts/verify-cli-package/verify.errors'
import { failedDocument, okDocument, printed } from './support/fakes'

/**
 * The verdict for a finished process.
 * @param stdout - What it printed.
 * @param code - Its exit status.
 * @returns The verdict.
 */
const verdict = (stdout: string, code = 0) =>
  Effect.runPromise(readVerdict(printed(stdout, code)))

describe('CLI result parsing', () => {
  test('an ok document with exit 0 passes and counts warnings', async () => {
    expect(await verdict(okDocument)).toEqual({
      status: 'ok',
      warnings: 1,
      error: null,
    })
  })

  test('a failure document yields tag, code, message and pointer', async () => {
    expect(await verdict(failedDocument, 1)).toEqual({
      status: 'failed',
      warnings: 0,
      error: {
        tag: 'Cli.TargetFailed',
        code: 'MCP_TOOL_LIMIT',
        message:
          'The mcp target failed during selection: Select at most 500 operations.',
        pointer: '/paths',
      },
    })
  })

  test('an ok document with a non-zero exit still fails', async () => {
    const result = await verdict(okDocument, 134)
    expect(result.status).toBe('failed')
    expect(result.error?.tag).toBe('NonZeroExit')
  })

  test('output without a document fails with the end of stderr', async () => {
    const result = await Effect.runPromise(
      readVerdict({ code: 134, stdout: '', stderr: 'heap out of memory\n' }),
    )
    expect(result.error?.tag).toBe('NoJsonResult')
    expect(result.error?.message).toContain('exit 134')
    expect(result.error?.message).toContain('heap out of memory')
  })

  test('a timeout and a start failure are told apart', () => {
    const failed = (reason: string) =>
      failedToRun(
        new CommandFailed({ command: 'node', reason, output: '' }),
        420,
      )
    expect(failed('timed out').verdict.error?.tag).toBe('Timeout')
    expect(failed('timed out').verdict.error?.code).toBe('STEP_TIMEOUT')
    expect(failed('timed out').verdict.error?.message).toContain('420 s')
    expect(failed('could not run: ENOENT').verdict.error?.tag).toBe(
      'SpawnFailed',
    )
    expect(failed('timed out').exitCode).toBeNull()
  })
})
