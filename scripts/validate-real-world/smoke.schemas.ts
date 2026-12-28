/**
 * The two JSON messages exchanged with the smoke driver process:
 * `SmokeRequest` is the corpus entry's `smoke` call, passed as one argument,
 * and `SmokeReply` is the single line the driver prints on stdout.
 * `SdkModule` is the driver's check that the generated `index.ts` it imported
 * really exports an `SdkClient` class before anything is constructed.
 */
import * as Schema from 'effect/Schema'
import { SmokeCall } from './corpus.schemas'
import type { SdkModule as SdkModuleType } from './smoke.types'

/** The call to make, as JSON text. */
export const SmokeRequest = Schema.fromJsonString(SmokeCall)

/** What the driver reports: the outcome and a short response preview or error. */
export const SmokeReply = Schema.fromJsonString(
  Schema.Struct({
    status: Schema.Literals(['ok', 'failed', 'unavailable']),
    detail: Schema.String,
  }),
)

/**
 * A module namespace that exports an `SdkClient` constructor. The guard checks
 * the export exists and is a function; that it is the generator's client class
 * follows from the path the driver imports (`<out>/out/<name>/sdk/index.ts`).
 */
export const SdkModule = Schema.declare(
  (value): value is SdkModuleType =>
    typeof value === 'object' &&
    value !== null &&
    typeof Reflect.get(value, 'SdkClient') === 'function',
)
