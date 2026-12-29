/**
 * Behavior of the formatter's worker threads (issue 67). A batch over the
 * worker threshold must really run on workers (the report says how many) and
 * give the same text as one file at a time, with a large file kept on the
 * calling thread. The bound is process-wide: concurrent `formatFiles` calls
 * take turns, so the number of live threads never passes
 * `formatConcurrency`. A worker that crashed is not fatal: its files are
 * formatted on the calling thread, and the stop is logged once. Interrupting
 * a call terminates its threads.
 *
 * Skipped assertions: on a machine with fewer than three cores the formatter
 * starts no workers, so `workerCountFor` is used for the expected count.
 */
import { availableParallelism } from 'node:os'
import { expect, it } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import * as Fiber from 'effect/Fiber'
import * as Logger from 'effect/Logger'
import { check } from 'prettier'
import {
  formatConcurrency,
  largeSourceCharacters,
  prettierOptionsFor,
  workerBatchCharacters,
} from '../../src/formatting/code-formatter.config'
import {
  makePoolRunner,
  workerCountFor,
} from '../../src/formatting/code-formatter.pool'
import { CodeFormatter } from '../../src/formatting/code-formatter.service'
import {
  liveFormatWorkers,
  spawnFormatWorker,
} from '../../src/formatting/code-formatter.worker'

/** A schema registry the way the emitter writes it: quoted keys on one long line. */
const registry = `export const petSchemas = {"addPet": {"body": z.object({"id": z.number().int().optional(), "name": z.string(), "photoUrls": z.array(z.string()), "status": z.enum(["available", "pending", "sold"]).optional()})}}\n`

/**
 * Build a batch that is over the worker threshold.
 * @param label - Prefix that keeps the paths of two batches apart.
 * @returns Eight files of small registries, together well over `workerBatchCharacters`.
 */
const batchOf = (label: string) => {
  const size = Math.ceil(workerBatchCharacters / 6 / registry.length) + 1
  return Array.from({ length: 8 }, (_, index) => ({
    path: `sdk/${label}${index}.schemas.ts`,
    content: Array.from({ length: size }, (_, n) =>
      registry.replace('petSchemas', `${label}${index}_${n}`),
    ).join(''),
  }))
}

/**
 * Wait until a condition holds.
 * @param holds - Condition read from outside the Effect runtime, such as the number of live threads.
 * @returns A lazy Effect that polls every 5 ms and completes once `holds` is true; the test's own timeout bounds it.
 */
const waitUntil = (holds: () => boolean): Effect.Effect<void> =>
  Effect.suspend(() =>
    holds()
      ? Effect.void
      : Effect.sleep('5 millis').pipe(Effect.andThen(waitUntil(holds))),
  )

it.live(
  'formats a large batch on workers to the same text as one file at a time',
  () =>
    Effect.gen(function* () {
      const formatter = yield* CodeFormatter
      const batch = batchOf('r')
      // One file over the size that stays on the calling thread, beside the workers' files.
      const big = {
        path: 'sdk/big.schemas.ts',
        content: registry.repeat(
          Math.ceil(largeSourceCharacters / registry.length) + 1,
        ),
      }
      const all = [...batch, big]
      const { files, report } = yield* formatter.formatFiles(all)
      expect(report).toMatchObject({ formatted: 9, failures: [] })
      expect(report.workers).toBe(
        workerCountFor(all.map((file) => file.content)),
      )
      expect(report.workers).toBeGreaterThanOrEqual(
        availableParallelism() >= 3 ? 2 : 0,
      )
      // Invariant: the batch above has eight entries.
      const first = batch[0]!
      const alone = yield* formatter.formatSource(first.path, first.content)
      expect(files[0]?.content).toBe(alone)
      for (const file of files)
        expect(
          yield* Effect.promise(() =>
            check(file.content, prettierOptionsFor(file.path)),
          ),
          file.path,
        ).toBe(true)
      expect(liveFormatWorkers()).toBe(0)
    }),
  120_000,
)

it.live(
  'keeps the worker limit across concurrent calls',
  () =>
    Effect.gen(function* () {
      const formatter = yield* CodeFormatter
      let peak = 0
      const watch = yield* Effect.forkChild(
        waitUntil(() => {
          peak = Math.max(peak, liveFormatWorkers())
          return false
        }),
      )
      const outcomes = yield* Effect.forEach(
        ['a', 'b', 'c'],
        (label) => formatter.formatFiles(batchOf(label)),
        { concurrency: 'unbounded' },
      )
      yield* Fiber.interrupt(watch)
      for (const { report } of outcomes)
        expect(report).toMatchObject({ formatted: 8, failures: [] })
      expect(peak).toBeGreaterThanOrEqual(2)
      expect(peak).toBeLessThanOrEqual(formatConcurrency)
      expect(liveFormatWorkers()).toBe(0)
    }),
  180_000,
)

it.live(
  'formats on the calling thread when a worker has crashed, and says so once',
  () =>
    Effect.gen(function* () {
      const warnings: string[] = []
      const logger = Logger.make((options) => {
        if (options.logLevel === 'Warn') warnings.push(String(options.message))
      })
      const batch = batchOf('c').map((file) => ({
        ...file,
        content: file.content.slice(0, registry.length * 3),
      }))
      const texts = yield* Effect.gen(function* () {
        const slots = yield* Effect.forEach([0, 1], () => spawnFormatWorker)
        // Invariant: two workers were just started.
        const crashed = slots[0]!
        // The worker program reads a property of what it is posted, so this message makes its thread throw and exit.
        crashed.worker.postMessage(null)
        yield* waitUntil(() => crashed.stopped)
        const run = yield* makePoolRunner(slots)
        return yield* Effect.forEach(
          batch,
          (file) => run(file.path, file.content),
          { concurrency: formatConcurrency },
        )
      }).pipe(Effect.scoped, Effect.provide(Logger.layer([logger])))
      const formatter = yield* CodeFormatter
      const expected = yield* Effect.forEach(batch, (file) =>
        formatter.formatSource(file.path, file.content),
      )
      expect(texts).toEqual(expected)
      expect(warnings).toEqual([
        'Formatting worker stopped; its files are formatted on the calling thread',
      ])
    }),
  120_000,
)

it.live(
  'terminates its worker threads when the call is interrupted',
  () =>
    Effect.gen(function* () {
      const formatter = yield* CodeFormatter
      const running = yield* Effect.forkChild(
        formatter.formatFiles([...batchOf('i'), ...batchOf('j')]),
      )
      yield* waitUntil(() => liveFormatWorkers() > 0)
      yield* Fiber.interrupt(running)
      yield* waitUntil(() => liveFormatWorkers() === 0)
      expect(liveFormatWorkers()).toBe(0)
      // The turn is free again: the next call is not stuck behind the interrupted one.
      const next = yield* formatter.formatFiles(batchOf('k').slice(0, 1))
      expect(next.report.formatted).toBe(1)
    }),
  120_000,
)
