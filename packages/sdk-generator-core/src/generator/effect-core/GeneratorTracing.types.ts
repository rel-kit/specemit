import type { generatorSpans } from './GeneratorTracing'

/**
 * Generator span name contract used by SDK generation.
 */
export type GeneratorSpanName =
  (typeof generatorSpans)[keyof typeof generatorSpans]
