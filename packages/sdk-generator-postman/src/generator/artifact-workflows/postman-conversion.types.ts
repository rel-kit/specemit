/**
 * Types for `postman-conversion.ts`: the shape of the function that starts an
 * `openapi-to-postmanv2` call on a given document. `postman.ts` supplies one
 * per workflow (export or sync) with the converter options already bound.
 */
import type { Callback } from 'openapi-to-postmanv2'
import type { JsonObject } from '@specemit/sdk-generator-shared/generator/artifact-workflows/types'

/**
 * Starts one converter call.
 * @param document - Contract handed to the converter, which may mutate it.
 * @returns A function that runs the converter and reports through the Node-style callback.
 */
export type ConversionStart = (
  document: JsonObject,
) => (callback: Callback) => void
