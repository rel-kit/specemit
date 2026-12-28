/**
 * Spec for tuple schemas in the generated validators. `prefixItems`, which
 * canonicalization also produces from draft-04 array-form `items`, is emitted
 * as a Zod or Valibot tuple, evaluated with the real library, and checked
 * against JSON Schema 2020-12 semantics: positions are validated when present,
 * further elements follow `items`, and `items: false` closes the tuple. The
 * JSON Schema projection handed to MCP clients keeps the same keywords.
 */
import { describe, expect, it } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import * as v from 'valibot'
import * as z from 'zod/v4'
import { createMcpSchemaEmitter } from '../../src/generator/generate/schemaEmitter'
import type { SchemaBackend } from '../../src/generator/generate/schemaEmitter.types'

/** A value a generated validator is asked to accept or reject. */
type Sample = readonly (string | number | null)[] | string

/** Tuple with two typed positions and unconstrained further elements. */
const openTuple = {
  type: 'array',
  prefixItems: [{ type: 'string' }, { type: 'number' }],
}

/** The same tuple with further elements forbidden. */
const closedTuple = { ...openTuple, items: false }

/**
 * Emit a schema for one backend and build a predicate from the real library.
 * @param backend - Validator library to emit for and evaluate with.
 * @param schema - JSON Schema to emit as an input validator.
 * @returns A predicate telling whether a sample passes the emitted validator.
 */
const accepts = (backend: SchemaBackend, schema: typeof openTuple) => {
  const expression = createMcpSchemaEmitter({}, backend).emit(
    schema,
    'input',
    '/schema',
  )
  if (backend === 'zod') {
    const validator: z.ZodType = new Function('z', `return ${expression}`)(z)
    return (sample: Sample) => validator.safeParse(sample).success
  }
  const validator: v.GenericSchema = new Function('v', `return ${expression}`)(
    v,
  )
  return (sample: Sample) => v.safeParse(validator, sample).success
}

describe.each(['zod', 'valibot'] as const)('%s tuple validators', (backend) => {
  it.effect('validate positions and leave further elements open', () =>
    Effect.sync(() => {
      const valid = accepts(backend, openTuple)
      expect([['a', 1], ['a'], [], ['a', 1, null, 'extra']].map(valid)).toEqual(
        [true, true, true, true],
      )
      expect([[1, 1], ['a', 'b'], 'a'].map(valid)).toEqual([
        false,
        false,
        false,
      ])
    }),
  )

  it.effect('reject further elements when items is false', () =>
    Effect.sync(() => {
      const valid = accepts(backend, closedTuple)
      expect([['a', 1], ['a']].map(valid)).toEqual([true, true])
      expect([['a', 1, 2], [1]].map(valid)).toEqual([false, false])
    }),
  )
})

it.effect('keeps prefixItems in the projected JSON Schema', () =>
  Effect.sync(() => {
    const emitter = createMcpSchemaEmitter({}, 'zod')
    const standard = emitter.standard('schema', closedTuple, 'input')
    expect(standard).toContain(JSON.stringify(closedTuple))
    expect(emitter.diagnostics).toEqual([])
  }),
)
