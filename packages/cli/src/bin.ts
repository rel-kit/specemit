#!/usr/bin/env node
/**
 * The `specemit` executable. It picks the Bun platform when running under Bun
 * and the Node platform otherwise (each loaded lazily so neither runtime loads
 * the other's packages), runs `runCli` with the process arguments, and ends the
 * process with the exit code the program returned: 0, 1, 2, 3, or 130 when the
 * run was interrupted. Everything else lives in `main.ts`.
 */
import * as Cause from 'effect/Cause'
import * as Effect from 'effect/Effect'
import * as Exit from 'effect/Exit'
import type { Teardown } from 'effect/Runtime'
import * as Stdio from 'effect/Stdio'
import { runCli } from './main'

/**
 * End the process with the code the program returned.
 * @param exit - The program's outcome: an exit code, or an interruption.
 * @param onExit - Runtime callback that ends the process.
 */
const teardown: Teardown = (exit, onExit) => {
  if (Exit.isSuccess(exit))
    return onExit(typeof exit.value === 'number' ? exit.value : 0)
  return onExit(Cause.hasInterruptsOnly(exit.cause) ? 130 : 1)
}

const runtime = process.versions.bun
  ? await import('./services/platform.bun')
  : await import('./services/platform.node')

const program = Effect.gen(function* () {
  const stdio = yield* Stdio.Stdio
  return yield* runCli(yield* stdio.args)
})

runtime.runMain(program.pipe(Effect.provide(runtime.platform)), {
  disableErrorReporting: true,
  teardown,
})
