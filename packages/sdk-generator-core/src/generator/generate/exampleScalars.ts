/**
 * Makes one string or number of an example satisfy the constraints the
 * generated validator enforces for it: `enum`, `format`, `pattern`,
 * `minLength`/`maxLength` for strings and `enum`, `minimum`/`maximum` (also
 * exclusive), `multipleOf` and the safe integer range for numbers.
 * `exampleConformance.ts` calls it for every scalar it reaches.
 *
 * A string that fails is replaced by the first of the schema's own `example`,
 * `examples`, `default` and `enum` values, a sample of its format, a sample
 * built from its pattern, or the value padded or cut to length, that passes
 * every constraint. When none does, a placeholder from `examplePlaceholder.ts`
 * is returned, so the example never shows a literal the SDK rejects. Fills and
 * pattern tests are bounded by `exampleLimits.ts`. Pure and synchronous.
 */
import { acceptsFormat, formatSample } from './exampleFormats'
import { fillTarget, isBoundedPattern, maxFilledLength } from './exampleLimits'
import { samplePattern } from './examplePattern'
import { examplePlaceholder } from './examplePlaceholder'
import type { ContractNode, ContractValue } from './operationContract.types'
import { isUnicodePattern } from './schemaEmitter.keywords'

/**
 * Read a numeric keyword.
 * @param value - Keyword value from the schema.
 * @returns The number, or `undefined` when the keyword is absent or not a number.
 */
const numberOf = (value: ContractValue | undefined): number | undefined =>
  typeof value === 'number' ? value : undefined

/**
 * Tell whether a string passes every enforced constraint of its schema.
 * @param schema - Resolved string schema.
 * @param value - Candidate example value.
 * @returns True when the generated validator would accept the value; a pattern the validator leaves out because it does not compile is not tested, and a pattern `isBoundedPattern` rejects is never run, so no value passes it.
 */
const stringAccepts = (schema: ContractNode, value: string): boolean => {
  const { enum: allowed, format, pattern } = schema
  if (Array.isArray(allowed) && !allowed.includes(value)) return false
  if (typeof format === 'string' && !acceptsFormat(format, value)) return false
  if (value.length < (numberOf(schema.minLength) ?? 0)) return false
  if (value.length > (numberOf(schema.maxLength) ?? Infinity)) return false
  if (typeof pattern !== 'string' || !isUnicodePattern(pattern)) return true
  return isBoundedPattern(pattern) && new RegExp(pattern, 'u').test(value)
}

/**
 * Pad or cut a string to the schema's length bounds.
 * @param schema - Resolved string schema.
 * @param value - Example value of the wrong length.
 * @returns The value repeated up to `minLength` (at most `maxFilledLength`) and cut at `maxLength`; a cut never splits a surrogate pair, it ends one unit earlier.
 */
const fitLength = (schema: ContractNode, value: string): string => {
  const minimum = fillTarget(schema.minLength, maxFilledLength)
  const filler = value || 'x'
  const padded =
    value.length < minimum
      ? filler.repeat(Math.ceil(minimum / filler.length))
      : value
  const maximum = numberOf(schema.maxLength) ?? padded.length
  const end = Math.min(Math.max(minimum, Math.floor(maximum), 0), padded.length)
  const last = padded.charCodeAt(end - 1)
  const splitsPair = end < padded.length && last >= 0xd800 && last <= 0xdbff
  return padded.slice(0, splitsPair ? end - 1 : end)
}

/**
 * Describe the string a reader has to supply.
 * @param schema - Resolved string schema no sample satisfies.
 * @returns A short hint naming the pattern or format.
 */
const stringHint = (schema: ContractNode): string => {
  if (typeof schema.pattern === 'string')
    return `string matching ${schema.pattern}`
  return typeof schema.format === 'string'
    ? `${schema.format} string`
    : 'string accepted by the schema'
}

/**
 * Make a string example satisfy its schema.
 * @param schema - Resolved string schema.
 * @param value - Documented or sampled value.
 * @returns The value when it passes, else the first passing replacement, else a placeholder marker.
 */
export const conformString = (schema: ContractNode, value: string): string => {
  if (stringAccepts(schema, value)) return value
  const candidates: ReadonlyArray<ContractValue | undefined> = [
    schema.example,
    ...(Array.isArray(schema.examples) ? schema.examples : []),
    schema.default,
    ...(Array.isArray(schema.enum) ? schema.enum : []),
    typeof schema.format === 'string' ? formatSample(schema.format) : undefined,
    typeof schema.pattern === 'string'
      ? samplePattern(schema.pattern)
      : undefined,
    fitLength(schema, value),
  ]
  const replacement = candidates.find(
    (candidate): candidate is string =>
      typeof candidate === 'string' && stringAccepts(schema, candidate),
  )
  return replacement ?? examplePlaceholder(stringHint(schema))
}

/**
 * Read the inclusive bounds of a number schema.
 * @param schema - Resolved number schema.
 * @param isInteger - True when the validator also requires a safe integer.
 * @returns The lowest and highest accepted value; an exclusive bound moves by one for an integer and by a thousandth otherwise, and a fractional bound of an integer moves inward to the next whole number (`maximum: 5.5` gives 5).
 */
const numberBounds = (
  schema: ContractNode,
  isInteger: boolean,
): readonly [number, number] => {
  const step = isInteger ? 1 : 0.001
  const limit = isInteger ? Number.MAX_SAFE_INTEGER : Infinity
  const inward = (bound: number, round: (value: number) => number): number =>
    isInteger && Number.isFinite(bound) ? round(bound) : bound
  // OpenAPI 3.0 writes `exclusiveMinimum: true` next to `minimum`; 3.1 a number.
  const minimum = numberOf(schema.minimum)
  const maximum = numberOf(schema.maximum)
  const above = numberOf(schema.exclusiveMinimum)
  const below = numberOf(schema.exclusiveMaximum)
  const lower = Math.max(
    (minimum ?? -Infinity) + (schema.exclusiveMinimum === true ? step : 0),
    above === undefined ? -Infinity : above + step,
    -limit,
  )
  const upper = Math.min(
    (maximum ?? Infinity) - (schema.exclusiveMaximum === true ? step : 0),
    below === undefined ? Infinity : below - step,
    limit,
  )
  return [inward(lower, Math.ceil), inward(upper, Math.floor)]
}

/**
 * Move a number onto a multiple.
 * @param value - Number inside its bounds.
 * @param multiple - Positive `multipleOf` of the schema.
 * @param round - `Math.ceil` for the next multiple, `Math.floor` for the one before.
 * @returns The multiple, printed with the decimals of `multipleOf` so `0.1` steps give `0.3` and not `0.30000000000000004`.
 */
const alignTo = (
  value: number,
  multiple: number,
  round: (quotient: number) => number,
): number => {
  const decimals = /\.(\d+)$/.exec(String(multiple))?.[1]?.length ?? 0
  // The quotient is rounded first so 0.3 / 0.1 = 2.9999999999999996 counts as 3.
  const quotient = Number((value / multiple).toFixed(9))
  const aligned = round(quotient) * multiple
  return decimals ? Number(aligned.toFixed(decimals)) : aligned
}

/**
 * Make a number example satisfy its schema.
 * @param schema - Resolved number or integer schema.
 * @param value - Documented or sampled value.
 * @param isInteger - True when the schema's type is `integer`.
 * @returns A listed `enum` value, or the value moved inside its bounds, rounded for an integer and aligned to `multipleOf` when the bounds allow.
 */
export const conformNumber = (
  schema: ContractNode,
  value: number,
  isInteger: boolean,
): number => {
  const allowed = Array.isArray(schema.enum)
    ? schema.enum.filter((item) => typeof item === 'number')
    : []
  if (allowed.length)
    return allowed.includes(value) ? value : allowed[0] ?? value
  const [lower, upper] = numberBounds(schema, isInteger)
  const bounded = Math.min(Math.max(value, lower), upper)
  const rounded = isInteger ? Math.min(Math.ceil(bounded), upper) : bounded
  const multiple = numberOf(schema.multipleOf)
  if (!multiple || multiple < 0 || rounded % multiple === 0) return rounded
  const up = alignTo(rounded, multiple, Math.ceil)
  return up <= upper ? up : alignTo(rounded, multiple, Math.floor)
}
