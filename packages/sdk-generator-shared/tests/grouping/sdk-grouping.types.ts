/**
 * Types of `sdk-grouping.spec.ts`: the part of a parsed operation the SDK
 * name functions read.
 */
import type { Operation } from '../../src/openapi/common/interfaces/client'

/** Name, path, service and, in tag mode, the stamped group of an operation. */
export type PlacedOperation = Pick<
  Operation,
  'name' | 'path' | 'service' | 'sdkGroupName'
>
