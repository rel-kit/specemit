/**
 * Runs one `openapi-to-postmanv2` call and turns its callback into an Effect,
 * and explains a failed conversion. `postman.ts` hands it the private working
 * copy of the contract: `dropEmptyServerOverrides` first removes path-level
 * `servers: []` entries, which the converter dereferences without a length
 * check and crashes on, and `convertCollection` then yields the collection or
 * fails with `POSTMAN_CONVERSION_FAILED` carrying the converter's own reason.
 * When the caller supplies a way to retry with fewer paths, the failure also
 * names the single path item that still fails on its own, found by bisection.
 * Nothing here owns the seeded random source or the conversion permit; the
 * caller wraps the whole Effect in `withConversionRandom`.
 */
import * as Effect from 'effect/Effect'
import type { Callback } from 'openapi-to-postmanv2'
import {
  isRecord,
  pointerToken,
  record,
  workflowError,
  workflowFailure,
  type ArtifactWorkflowError,
} from '@specemit/sdk-generator-shared/generator/artifact-workflows/core'
import type { JsonObject } from '@specemit/sdk-generator-shared/generator/artifact-workflows/types'
import type { ConversionStart } from './postman-conversion.types'
export type { ConversionStart } from './postman-conversion.types'

/** Reason reported when the converter fails without saying why. */
const silentReason = 'the converter returned no collection and no reason'

/**
 * Remove path-level `servers: []` entries from a private working document.
 * @param document - Working copy of the contract; it is mutated in place.
 * @returns JSON Pointers of the removed entries, in document order.
 * @remarks An empty override declares no server, so the path keeps the
 * document-level servers exactly as if the key were absent. The converter
 * reads `servers[0].variables` for every path item that has the key.
 */
export const dropEmptyServerOverrides = (document: JsonObject): string[] => {
  const dropped: string[] = []
  for (const [path, item] of Object.entries(record(document.paths))) {
    if (!isRecord(item) || !Array.isArray(item.servers)) continue
    if (item.servers.length > 0) continue
    delete item.servers
    dropped.push(`/paths/${pointerToken(path)}/servers`)
  }
  return dropped
}

/**
 * Run one converter call and settle with its collection or its stated reason.
 * @param start - Starts the converter with the supplied Node-style callback.
 * @returns A lazy Effect yielding the collection object; it fails with the converter's reason as a plain string.
 */
const attempt = (start: (callback: Callback) => void) =>
  Effect.callback<JsonObject, string>((resume) => {
    try {
      start((error, result) => {
        const collection = result?.output?.find(
          (output) => output.type === 'collection',
        )?.data
        if (!error && result?.result && isRecord(collection))
          return resume(Effect.succeed(collection))
        resume(Effect.fail(error?.message ?? result?.reason ?? silentReason))
      })
    } catch (thrown) {
      resume(Effect.fail(workflowError(thrown, 'postman').message))
    }
  })

/**
 * Keep only the named path items of a document.
 * @param document - Contract to copy; it is not mutated.
 * @param paths - Path keys to keep.
 * @returns A deep copy whose `paths` holds just those keys.
 */
const withPaths = (
  document: JsonObject,
  paths: readonly string[],
): JsonObject => {
  const all = record(document.paths)
  return structuredClone({
    ...document,
    paths: Object.fromEntries(paths.map((path) => [path, all[path]])),
  })
}

/**
 * Find the one path item that makes conversion fail, by halving the path list.
 * @param document - Contract that failed to convert; it is not mutated.
 * @param start - Starts the converter on a given document.
 * @returns A lazy Effect yielding the path item's JSON Pointer, or `undefined` when no single path fails on its own.
 * @remarks Runs about log2(paths) extra conversions, and only after a failure.
 * The converter itself prints each exception it catches to stderr, so a
 * failing contract shows one stack trace per retry.
 */
const locateFailingPath = (document: JsonObject, start: ConversionStart) => {
  const fails = (paths: readonly string[]) =>
    attempt(start(withPaths(document, paths))).pipe(
      Effect.match({ onFailure: () => true, onSuccess: () => false }),
    )
  return Effect.gen(function* () {
    let candidates = Object.keys(record(document.paths))
    while (candidates.length > 1) {
      const half = candidates.slice(0, Math.ceil(candidates.length / 2))
      candidates = (yield* fails(half)) ? half : candidates.slice(half.length)
    }
    const [path] = candidates
    if (path === undefined || !(yield* fails([path]))) return undefined
    return `/paths/${pointerToken(path)}`
  })
}

/**
 * Build the typed conversion failure.
 * @param phase - Workflow phase reported with the failure.
 * @param reason - The converter's own explanation.
 * @param pointer - Path item that fails on its own, when one was found.
 * @returns `POSTMAN_CONVERSION_FAILED` whose message and diagnostic carry the reason and pointer.
 */
const conversionFailure = (
  phase: string,
  reason: string,
  pointer: string | undefined,
): ArtifactWorkflowError =>
  workflowFailure(
    'POSTMAN_CONVERSION_FAILED',
    phase,
    `Postman conversion could not produce a valid collection: ${reason}${pointer === undefined ? '' : ` (while converting ${pointer})`}`,
    pointer,
  )

/**
 * Convert a document to a Postman collection, explaining any failure.
 * @param start - Starts the converter on a given document; called once, and again on copies only to locate a failure.
 * @param document - Private working copy of the contract; the converter may mutate it.
 * @param phase - Workflow phase reported with a failure.
 * @returns A lazy Effect yielding the collection object; it fails with `ArtifactWorkflowError` code `POSTMAN_CONVERSION_FAILED`.
 */
export const convertCollection = (
  start: ConversionStart,
  document: JsonObject,
  phase: string,
): Effect.Effect<JsonObject, ArtifactWorkflowError> => {
  // The converter mutates its input, so the bisection needs an untouched copy.
  const original = structuredClone(document)
  return attempt(start(document)).pipe(
    Effect.catch((reason) =>
      locateFailingPath(original, start).pipe(
        Effect.flatMap((pointer) =>
          Effect.fail(conversionFailure(phase, reason, pointer)),
        ),
      ),
    ),
  )
}
