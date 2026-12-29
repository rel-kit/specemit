/**
 * Decides when a batch of files is formatted on worker threads and builds
 * the runner that does it. A pool is a fixed set of workers and a queue of
 * the idle ones: a file takes a worker, formats on it and puts it back, so no
 * worker ever has two jobs and the number of files in flight never exceeds
 * the number of workers. A file of `largeSourceCharacters` or more does not
 * go to a worker: such files take turns on the calling thread, so the peak
 * memory of a batch is one large file plus the workers. Batches themselves
 * take turns (`code-formatter.limits.ts`), which makes both bounds hold for
 * the whole process. The workers belong to the caller's scope and are
 * terminated when it closes.
 *
 * The pool is an optimisation, never a point of failure: the job of a worker
 * that stopped is formatted on the calling thread with the same options and
 * the same result. The stopped worker is then retired, with one warning, and
 * its place in the queue formats on the calling thread from then on.
 */
import * as Effect from 'effect/Effect'
import * as Queue from 'effect/Queue'
import * as Semaphore from 'effect/Semaphore'
import { availableParallelism } from 'node:os'
import {
  formatConcurrency,
  largeSourceCharacters,
  prettierOptionsFor,
  workerBatchCharacters,
} from './code-formatter.config'
import {
  formatFailure,
  formatSource,
  settledText,
} from './code-formatter.source'
import type { FormatRunner } from './code-formatter.types'
import { runOnWorker, spawnFormatWorker } from './code-formatter.worker'
import type { WorkerSlot } from './code-formatter.worker.types'

/**
 * How many worker threads a batch gets.
 * @param sources - Contents of the files that will be formatted.
 * @returns `0` when the batch is small enough for the calling thread or the machine has a single core to spare; otherwise between 2 and `formatConcurrency`, never more than the number of files.
 */
export const workerCountFor = (sources: ReadonlyArray<string>): number => {
  const characters = sources.reduce((sum, source) => sum + source.length, 0)
  if (characters < workerBatchCharacters) return 0
  const count = Math.min(
    formatConcurrency,
    sources.length,
    availableParallelism() - 1,
  )
  return count < 2 ? 0 : count
}

/**
 * Format one file on a worker, or on the calling thread when the worker has stopped.
 * @param slot - A worker taken from the idle queue.
 * @param path - Path that selects the parser.
 * @param source - Full contents of the file.
 * @returns A lazy Effect yielding the formatted text, or `FormatFailed` exactly as `formatSource` would report it.
 */
const formatOnSlot = (slot: WorkerSlot, path: string, source: string) =>
  runOnWorker(slot, { source, options: prettierOptionsFor(path) }).pipe(
    Effect.flatMap((reply) =>
      reply.ok
        ? settledText(path, reply)
        : Effect.fail(formatFailure(path, new Error(reply.message))),
    ),
    // The stop is reported once, by `putBack`, when the slot is retired.
    Effect.catchTag('Specemit.FormatWorkerStopped', () =>
      formatSource(path, source),
    ),
  )

/**
 * Return a slot to the idle queue, retiring it first when its worker has stopped.
 * @param idle - Queue of the pool's idle slots.
 * @param slot - The slot a file has finished with.
 * @returns A lazy Effect that puts the slot back. The first time a stopped slot comes back it is marked retired and one warning is logged; a retired slot stays in the queue as a place that formats on the calling thread.
 */
const putBack = (
  idle: Queue.Queue<WorkerSlot>,
  slot: WorkerSlot,
): Effect.Effect<void> =>
  Effect.suspend(() => {
    const offer = Queue.offer(idle, slot).pipe(Effect.asVoid)
    if (!slot.stopped || slot.retired) return offer
    slot.retired = true
    return Effect.logWarning(
      'Formatting worker stopped; its files are formatted on the calling thread',
    ).pipe(Effect.andThen(offer))
  })

/**
 * Build the runner that formats through a set of workers.
 * @param slots - Workers no other runner uses, at least one.
 * @returns A lazy Effect yielding the runner. Small files queue for a worker; large files take turns on the calling thread, which bounds peak memory.
 */
export const makePoolRunner = Effect.fn('CodeFormatter.poolRunner')(function* (
  slots: ReadonlyArray<WorkerSlot>,
) {
  const idle = yield* Queue.bounded<WorkerSlot>(slots.length)
  yield* Queue.offerAll(idle, slots)
  const large = yield* Semaphore.make(1)
  const pooled: FormatRunner = (path, source) =>
    Effect.acquireUseRelease(
      Queue.take(idle),
      (slot) =>
        slot.retired
          ? formatSource(path, source)
          : formatOnSlot(slot, path, source),
      (slot) => putBack(idle, slot),
    )
  const runner: FormatRunner = (path, source) =>
    source.length >= largeSourceCharacters
      ? Semaphore.withPermit(large, formatSource(path, source))
      : pooled(path, source)
  return runner
})

/**
 * Start a pool and return the runner that formats through it.
 * @param count - Number of worker threads, at least one.
 * @returns A lazy scoped Effect yielding the runner; `FormatWorkerStopped` when a thread cannot be created (threads already started are terminated with the scope).
 */
export const makeWorkerRunner = Effect.fn('CodeFormatter.startWorkers')(
  function* (count: number) {
    const slots = yield* Effect.forEach(
      Array.from({ length: count }),
      () => spawnFormatWorker,
    )
    return yield* makePoolRunner(slots)
  },
)
