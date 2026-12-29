/**
 * Runs a formatter over one source text until a pass changes nothing, so the
 * result is a fixed point: formatting it again returns the same bytes. A
 * single Prettier pass is not always one (an object literal that was emitted
 * on one line is laid out differently once it has been broken over several
 * lines), and generated files must not change when they are formatted again.
 *
 * `formatUntilStable` is deliberately self-contained (no imports, no outer
 * variables): `code-formatter.worker.ts` embeds its source text in the
 * worker threads' program, so the main thread and the workers run the same
 * loop.
 */
import type {
  PrettierFormat,
  StableResult,
} from './code-formatter.worker.types'

/**
 * Format a text repeatedly until it stops changing.
 * @param format - Prettier's `format`.
 * @param source - Full contents of the file.
 * @param options - Options passed unchanged to every pass.
 * @param maxPasses - Upper bound on passes; text that is already formatted needs one, generated text usually two.
 * @returns The last text and whether a pass left it unchanged. Rejects with Prettier's error when a pass throws.
 */
export const formatUntilStable = async (
  format: PrettierFormat,
  source: string,
  options: Parameters<PrettierFormat>[1],
  maxPasses: number,
): Promise<StableResult> => {
  let text = source
  for (let pass = 0; pass < maxPasses; pass++) {
    const next = await format(text, options)
    if (next === text) return { text, settled: true }
    text = next
  }
  return { text, settled: false }
}
