/**
 * Spec for the JSON Schema constructs that used to fail SDK, docs and MCP
 * generation on public contracts (Discord, Jira, Asana, Box, Plaid, GitHub,
 * Stripe, Twilio, OpenAI, DigitalOcean, Vercel, Cloudflare). Each fixture
 * holds one construct. The emitted Zod and Valibot validators are evaluated
 * with the real libraries: annotations are ignored, types are inferred from
 * sibling keywords and enum values, `not`, `propertyNames` and
 * `dependentRequired` are enforced, and a keyword without a validator is left
 * out with a warning that points at it. No construct fails the emitter.
 */
import { describe, expect, it } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import {
  inputConstraintNotEnforced,
  outputConstraintNotEnforced,
} from '../../src/generator/generate/schemaEmitter.diagnostics'
import { emitShape, loadShape } from './schema-emitter-harness'

/** Fixtures whose constructs are enforced or ignored without any finding. */
const faithfulShapes = [
  'content-encoding',
  'content-media-type',
  'allof-sibling-required',
  'allof-ref-description',
  'untyped-enum',
  'not',
  'property-names',
  'dependent-required',
] as const

/** Fixtures whose constructs are left out of the validator with a warning. */
const widenedShapes = [
  'pattern-properties',
  'if-then-else',
  'unevaluated-properties',
  'contains',
  'invalid-pattern',
  'unknown-type',
  'ambiguous-untyped-constraints',
] as const

describe.each(['zod', 'valibot'] as const)('%s validators', (backend) => {
  it.effect.each([...faithfulShapes, ...widenedShapes])(
    'accept and reject the %s samples',
    (name) =>
      Effect.sync(() => {
        const shape = loadShape(name)
        const emitted = emitShape(backend, shape.schema, shape)
        expect(shape.accepts.map(emitted.valid)).toEqual(
          shape.accepts.map(() => true),
        )
        expect(shape.rejects.map(emitted.valid)).toEqual(
          shape.rejects.map(() => false),
        )
      }),
  )

  it.effect.each(faithfulShapes)('emit %s without a finding', (name) =>
    Effect.sync(() => {
      const shape = loadShape(name)
      expect(emitShape(backend, shape.schema, shape).diagnostics).toEqual([])
    }),
  )

  it.effect.each(widenedShapes)('warn where %s is not enforced', (name) =>
    Effect.sync(() => {
      const shape = loadShape(name)
      const { diagnostics } = emitShape(backend, shape.schema, shape)
      expect(diagnostics.map((item) => item.pointer)).toEqual(shape.warnings)
      expect(new Set(diagnostics.map((item) => item.severity))).toEqual(
        new Set(['warning']),
      )
      expect(new Set(diagnostics.map((item) => item.code))).toEqual(
        new Set([inputConstraintNotEnforced]),
      )
    }),
  )

  it.effect('keep the response-side code for a widened output schema', () =>
    Effect.sync(() => {
      const shape = loadShape('pattern-properties')
      const { diagnostics } = emitShape(backend, shape.schema, {
        direction: 'output',
      })
      expect(diagnostics).toEqual([
        expect.objectContaining({
          code: outputConstraintNotEnforced,
          severity: 'warning',
          pointer: '/schema/patternProperties',
        }),
      ])
    }),
  )
})
