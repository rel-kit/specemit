/**
 * The `Terminal` service: runs a program in a real pseudo-terminal, which the
 * setup in `specemit init` needs, and answers each question when its text
 * appears. Each run has its own scope: the program is stopped and the terminal
 * closed when the run ends, fails, times out or is interrupted.
 */
import { stripVTControlCharacters } from 'node:util'
import * as Context from 'effect/Context'
import * as Effect from 'effect/Effect'
import * as Layer from 'effect/Layer'
import { CommandFailed } from '../verify-cli-package/verify.errors'
import type { TerminalRun, TerminalShape } from './terminal.types'
export type * from './terminal.types'

/** Longest wait for one question; generating and checking happen between two. */
const questionTimeout = '60 seconds'

/** Longest whole run, which ends with an install. */
const runTimeout = '8 minutes'

/** Wide enough that no question wraps. */
const size = { cols: 220, rows: 60 }

/** Longest wait for a program to stop what it started. */
const stopTimeout = '5 seconds'

/**
 * Describe a run for messages.
 * @param run - The run.
 * @returns Program and arguments, with the folder.
 */
const describe = (run: TerminalRun) =>
  `${[run.command, ...run.args].join(' ')} (in ${run.cwd})`

/**
 * Stop a program and close its terminal. It is asked first, because only the
 * CLI can stop its install, which runs in a process group of its own.
 * @param child - Program started in a terminal.
 * @returns Nothing, once the program has ended or was killed.
 */
const stop = (child: Bun.Subprocess) =>
  Effect.gen(function* () {
    if (child.exitCode === null && child.signalCode === null) {
      child.kill('SIGTERM')
      yield* Effect.promise(() => child.exited).pipe(
        Effect.timeoutOption(stopTimeout),
      )
    }
    try {
      process.kill(-child.pid, 'SIGKILL')
    } catch {
      // The whole group has already ended.
    }
    child.terminal?.close()
  })

/**
 * Start the program in a terminal.
 * @param run - Program, folder and environment.
 * @returns The process and a reader of its plain output, both ending with the scope; `CommandFailed` when it cannot start.
 */
const open = (run: TerminalRun) =>
  Effect.acquireRelease(
    Effect.try({
      try: () => {
        const decoder = new TextDecoder()
        let output = ''
        const child = Bun.spawn([run.command, ...run.args], {
          cwd: run.cwd,
          env: { ...run.env, TERM: 'xterm-256color' },
          terminal: {
            ...size,
            data: (_terminal, data) => {
              output += decoder.decode(data, { stream: true })
            },
          },
        })
        return { child, output: () => stripVTControlCharacters(output) }
      },
      catch: (cause) =>
        new CommandFailed({
          command: describe(run),
          reason: `could not run: ${cause}`,
          output: '',
        }),
    }),
    ({ child }) => stop(child),
  )

/**
 * Run a program and answer its questions.
 * @param run - Program, folder, environment and answers.
 * @returns Its plain output; see `TerminalShape.run` for the failures.
 */
const runInTerminal = Effect.fn('Terminal.run')(function* (run: TerminalRun) {
  const { child, output } = yield* open(run)
  const failed = (reason: string) =>
    new CommandFailed({
      command: describe(run),
      reason,
      output: output().slice(-4_000),
    })
  let seen = 0
  for (const { question, keys } of run.answers) {
    yield* Effect.sync(() => output().slice(seen).includes(question)).pipe(
      Effect.flatMap((shown) =>
        !shown && child.exitCode !== null
          ? Effect.fail(failed(`it ended before asking "${question}"`))
          : Effect.succeed(shown),
      ),
      Effect.delay('50 millis'),
      Effect.repeat({ until: (shown) => shown }),
      Effect.timeoutOrElse({
        duration: questionTimeout,
        orElse: () => Effect.fail(failed(`it did not ask "${question}"`)),
      }),
    )
    seen = output().length
    // The prompt reads keys once it is drawn.
    yield* Effect.sleep('200 millis')
    child.terminal?.write(keys)
  }
  const code = yield* Effect.promise(() => child.exited).pipe(
    Effect.timeoutOrElse({
      duration: runTimeout,
      orElse: () => Effect.fail(failed('timed out')),
    }),
  )
  if (code !== 0) return yield* failed(`exit ${code}`)
  return output()
}, Effect.scoped)

/** Runs programs that need a terminal; see `TerminalShape`. */
export class Terminal extends Context.Service<Terminal, TerminalShape>()(
  'specemit/monorepos/Terminal',
) {
  /** The live Layer; uses Bun's pseudo-terminals. */
  static readonly layer = Layer.succeed(
    this,
    Terminal.of({ run: runInTerminal }),
  )
}
