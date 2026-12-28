/**
 * Findings of the validator emitter in `schemaEmitter.ts`. When a keyword
 * narrows a value and the emitter has no validator call for it, the generated
 * schema accepts more than the contract does. Generation continues, and this
 * module records one `warning` per keyword location so the caller can show
 * what was widened and where. Request and response schemas keep separate
 * codes: a widened request schema lets a value through that the API will
 * reject, a widened response schema only checks less.
 */
import type { Direction, SchemaDiagnostic } from './schemaEmitter.types'

/** Code of a request-side constraint the generated schema does not enforce. */
export const inputConstraintNotEnforced = 'SCHEMA_INPUT_CONSTRAINT_NOT_ENFORCED'

/** Code of a response-side constraint the generated schema does not enforce. */
export const outputConstraintNotEnforced = 'MCP_OUTPUT_SCHEMA_DEGRADED'

/**
 * Record that a constraint was left out of a generated schema.
 * @param diagnostics - Findings of one emitter; appended to in place.
 * @param subject - What was left out, as the start of a sentence, such as
 * `Constraint patternProperties`.
 * @param pointer - JSON Pointer of the keyword or schema in the contract.
 * @param direction - Whether the schema validates a request or a response.
 * @returns Nothing; a finding already recorded for the same pointer is kept once.
 */
export const noteWidenedSchema = (
  diagnostics: SchemaDiagnostic[],
  subject: string,
  pointer: string,
  direction: Direction,
): void => {
  const code =
    direction === 'input'
      ? inputConstraintNotEnforced
      : outputConstraintNotEnforced
  if (
    diagnostics.some((item) => item.code === code && item.pointer === pointer)
  )
    return
  const side = direction === 'input' ? 'Input' : 'Output'
  diagnostics.push({
    code,
    phase: 'mcp-schema',
    severity: 'warning',
    message: `${side} ${subject} is not enforced by the generated schema; it accepts a wider set of values.`,
    pointer,
  })
}
