/**
 * Types shared by the formatting loop, the worker-thread adapter and the
 * pool: the formatter function the loop drives, the message a worker receives
 * and the reply it posts, and the main thread's handle on one worker.
 */
import type { Worker } from 'node:worker_threads'
import type { Options } from 'prettier'

/** Prettier's `format`, or a stand-in with the same contract. */
export type PrettierFormat = (
  source: string,
  options: Options,
) => Promise<string>

/** Outcome of `formatUntilStable`. */
export type StableResult = {
  /** Text after the last pass. */
  readonly text: string
  /** `true` when a pass returned its input unchanged. */
  readonly settled: boolean
}

/** One file sent to a worker; plain data, so it survives structured cloning. */
export type FormatJob = {
  /** Full contents of the file. */
  readonly source: string
  /** Prettier options, including `filepath`. */
  readonly options: Options
}

/** What a worker posts back for one job. */
export type FormatReply =
  | {
      /** The loop finished without throwing. */
      readonly ok: true
      /** Text after the last pass. */
      readonly text: string
      /** Whether the text reached a fixed point. */
      readonly settled: boolean
    }
  | {
      /** Prettier threw. */
      readonly ok: false
      /** The thrown error's message. */
      readonly message: string
    }

/** The main thread's handle on one worker. */
export type WorkerSlot = {
  /** The thread. */
  readonly worker: Worker
  /** Set once the thread has exited, failed or been abandoned mid-job; it is never sent another job. */
  stopped: boolean
  /** Set by the pool when it takes a stopped worker out of use and reports it, which happens once. */
  retired: boolean
}
