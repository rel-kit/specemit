/**
 * The process-wide bound on formatting. Every `formatFiles` call runs while
 * it holds the one permit of `formatTurn`, so batches take turns however
 * many targets are planned at once: the process never has more than
 * `formatConcurrency` formatting worker threads, and never more than one
 * large file being formatted on the calling thread. The semaphore is made
 * once per process, outside every Effect runtime, because the bound must
 * also hold between callers that share no scope or Layer.
 */
import * as Effect from 'effect/Effect'
import * as Semaphore from 'effect/Semaphore'

/** One permit: the batch that is being formatted right now. */
const formatTurn = Semaphore.makeUnsafe(1)

/**
 * Run one batch when it is its turn.
 * @typeParam A - Result of the batch.
 * @typeParam E - Failure of the batch.
 * @typeParam R - Requirements of the batch.
 * @param batch - The formatting of one list of files, workers included.
 * @returns A lazy Effect that waits for the batches ahead of it, runs `batch` and frees the turn when it ends, fails or is interrupted.
 */
export const inFormatTurn = <A, E, R>(
  batch: Effect.Effect<A, E, R>,
): Effect.Effect<A, E, R> => Semaphore.withPermit(formatTurn, batch)
