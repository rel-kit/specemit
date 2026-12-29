/**
 * Specs for the pattern sampler behind generated example values (issue 49).
 * An example must pass the `pattern` the SDK's validator enforces, so
 * `samplePattern` builds a string from the expression and returns nothing
 * when it cannot: the caller then prints a placeholder comment instead of an
 * invalid literal. Every sample is checked here against the real expression.
 */
import { expect, it } from '@effect/vitest'
import { conformString } from '../../src/generator/generate/exampleScalars'
import { placeholderHint } from '../../src/generator/generate/examplePlaceholder'
import { samplePattern } from '../../src/generator/generate/examplePattern'

it('builds a matching string for the constructs real contracts use', () => {
  const patterns = [
    '^AC[0-9a-fA-F]{32}$',
    '^\\+[1-9]\\d{1,14}$',
    '^(Mon|Tue|Wed), \\d{2} (Jan|Feb) \\d{4}$',
    '^[a-z0-9]+(?:[._-][a-z0-9]{2})?$',
    '^[^/]+/(?<name>\\w+)\\.json$',
    '^\\p{L}+ \\u0041\\x42$',
    '[A-Z]{2}-\\d{3,}?',
  ]
  for (const pattern of patterns) {
    const sample = samplePattern(pattern)
    expect(sample, pattern).toBeTypeOf('string')
    expect(new RegExp(pattern, 'u').test(sample ?? ''), pattern).toBe(true)
  }
  expect(samplePattern('^AC[0-9a-fA-F]{32}$')).toBe(`AC${'0'.repeat(32)}`)
})

it('gives up on look-arounds, back-references and invalid expressions', () => {
  expect(samplePattern('^(?=.*[A-Z]).{8,}$')).toBeUndefined()
  expect(samplePattern('^(a)\\1$')).toBeUndefined()
  expect(samplePattern('^(?<!x)y$')).toBeUndefined()
  expect(samplePattern('(?i)pcre-only')).toBeUndefined()
  // A repeated group that holds a quantifier is never run; see example-bounds.spec.ts.
  expect(
    samplePattern('^[a-z0-9]+(?:(?:\\.|_|__|-+)[a-z0-9]+)*$'),
  ).toBeUndefined()
})

it('prefers the schema own values before sampling the pattern', () => {
  const schema = { type: 'string', pattern: '^[A-Z]{3}$', enum: ['EUR', 'USD'] }
  expect(conformString(schema, 'a currency code')).toBe('EUR')
  expect(conformString({ ...schema, default: 'USD' }, 'x')).toBe('USD')
  expect(conformString(schema, 'USD')).toBe('USD')
})

it('returns a placeholder when no value satisfies the schema', () => {
  const value = conformString(
    { type: 'string', pattern: '^(?=.*\\d)(?=.*[a-z]).{8,}$' },
    'string',
  )
  expect(placeholderHint(value)).toBe(
    'string matching ^(?=.*\\d)(?=.*[a-z]).{8,}$',
  )
  expect(placeholderHint('string')).toBeUndefined()
})
