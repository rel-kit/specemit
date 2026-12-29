/**
 * Worker-thread adapter of the formatter. Prettier is CPU-bound, so large
 * batches are spread over a few `node:worker_threads` workers (Node and Bun).
 * Each worker runs a small inline program: it loads Prettier from the path
 * this module resolved (the same installed copy the main thread imports, so
 * it works from the published bundle), and answers one `FormatJob` at a time
 * with one `FormatReply`, using the same `formatUntilStable` loop as the main
 * thread.
 *
 * `spawnFormatWorker` ties a worker to the caller's scope: closing the scope
 * terminates the thread. `runOnWorker` sends one job and waits for its reply;
 * if the thread has stopped, or the caller is interrupted while it is busy,
 * the slot is marked stopped and never used again, and the caller gets
 * `FormatWorkerStopped` to format the file itself. A `terminate()` that
 * rejects is logged as a warning and never fails the caller.
 *
 * Each worker asks for a `workerHeapMegabytes` heap through `resourceLimits`.
 * Node enforces it: a worker that outgrows it exits and its file is
 * formatted on the calling thread. Bun accepts the option and ignores it
 * (checked on Bun 1.5.0: a worker limited to 32 MB allocated 400 MB), so on
 * Bun the bound on memory is the number of workers and the size of the
 * files sent to them, not a heap cap. `liveFormatWorkers` counts the
 * threads that are running, for the tests that prove the process-wide bound.
 */
import * as Effect from 'effect/Effect'
import { createRequire } from 'node:module'
import { Worker } from 'node:worker_threads'
import { maxFormatPasses, workerHeapMegabytes } from './code-formatter.config'
import { FormatWorkerStopped } from './code-formatter.errors'
import { formatUntilStable } from './code-formatter.stabilize'
import type {
  FormatJob,
  FormatReply,
  WorkerSlot,
} from './code-formatter.worker.types'

/**
 * The CommonJS program every worker evaluates.
 * @returns Source text that answers each posted `FormatJob` with one `FormatReply`.
 */
const workerProgram = (): string => `
const { parentPort, workerData } = require('node:worker_threads');
const prettier = require(workerData.prettierPath);
const formatUntilStable = ${formatUntilStable.toString()};
parentPort.on('message', (job) => {
  formatUntilStable(prettier.format, job.source, job.options, workerData.maxPasses).then(
    (result) => parentPort.postMessage({ ok: true, text: result.text, settled: result.settled }),
    (error) => parentPort.postMessage({ ok: false, message: String((error && error.message) || error) }),
  );
});`

/** Threads started by this module that have not exited yet. */
const running = new Set<Worker>()

/**
 * Count the worker threads that are running in this process.
 * @returns The number of threads started here whose `exit` event has not fired.
 */
export const liveFormatWorkers = (): number => running.size

/**
 * Start one worker thread.
 * @returns The slot for the new thread.
 * @throws Error when Prettier cannot be resolved or the runtime cannot start a thread.
 */
const startWorker = (): WorkerSlot => {
  const prettierPath = createRequire(import.meta.url).resolve('prettier')
  const worker = new Worker(workerProgram(), {
    eval: true,
    workerData: { prettierPath, maxPasses: maxFormatPasses },
    // Enforced by Node; accepted and ignored by Bun (see the module overview).
    resourceLimits: { maxOldGenerationSizeMb: workerHeapMegabytes },
  })
  const slot: WorkerSlot = { worker, stopped: false, retired: false }
  running.add(worker)
  // An unhandled `error` event would crash the process; a job in flight learns of it through `exit`.
  worker.on('error', () => {
    slot.stopped = true
  })
  worker.on('exit', () => {
    slot.stopped = true
    running.delete(worker)
  })
  return slot
}

/**
 * Stop a worker thread for good.
 * @param slot - The worker to stop; it is marked stopped first.
 * @returns A lazy Effect that never fails and completes when the thread has gone; a `terminate()` that rejects is logged as a warning.
 */
const terminateWorker = (slot: WorkerSlot): Effect.Effect<void> =>
  Effect.tryPromise({
    try: () => {
      slot.stopped = true
      return slot.worker.terminate()
    },
    catch: (thrown) =>
      new FormatWorkerStopped({
        reason: thrown instanceof Error ? thrown.message : String(thrown),
      }),
  }).pipe(
    Effect.asVoid,
    Effect.catchTag('Specemit.FormatWorkerStopped', (failed) =>
      Effect.logWarning('Formatting worker did not terminate cleanly').pipe(
        Effect.annotateLogs({ reason: failed.reason }),
      ),
    ),
  )

/**
 * Start a worker that lives as long as the caller's scope.
 * @returns A lazy scoped Effect yielding the slot; `FormatWorkerStopped` when the thread cannot be created. Closing the scope terminates the thread and waits for it.
 */
export const spawnFormatWorker = Effect.acquireRelease(
  Effect.try({
    try: startWorker,
    catch: (thrown) =>
      new FormatWorkerStopped({
        reason: thrown instanceof Error ? thrown.message : String(thrown),
      }),
  }),
  terminateWorker,
)

/**
 * Format one job on a worker.
 * @param slot - A worker no other job is using.
 * @param job - Source and options.
 * @returns A lazy Effect yielding the worker's reply, or `FormatWorkerStopped` when the thread has exited. On interruption the busy thread is terminated, because its late reply would otherwise answer the next job.
 */
export const runOnWorker = (
  slot: WorkerSlot,
  job: FormatJob,
): Effect.Effect<FormatReply, FormatWorkerStopped> =>
  Effect.callback<FormatReply, FormatWorkerStopped>((resume) => {
    if (slot.stopped) {
      resume(Effect.fail(new FormatWorkerStopped({ reason: 'thread exited' })))
      return
    }
    const { worker } = slot
    const detach = () => {
      worker.off('message', onReply)
      worker.off('exit', onExit)
      worker.off('error', onExit)
    }
    // Only `workerProgram` posts on this port, and it posts exactly one `FormatReply` per job.
    const onReply = (reply: FormatReply) => {
      detach()
      resume(Effect.succeed(reply))
    }
    const onExit = () => {
      detach()
      resume(Effect.fail(new FormatWorkerStopped({ reason: 'thread exited' })))
    }
    worker.on('message', onReply)
    worker.on('exit', onExit)
    // A runtime that reports an uncaught error without exiting must not leave the job waiting.
    worker.on('error', onExit)
    worker.postMessage(job)
    return Effect.suspend(() => {
      detach()
      // An interrupted job stops its thread on purpose, so the pool has nothing to warn about.
      slot.retired = true
      return terminateWorker(slot)
    })
  })
