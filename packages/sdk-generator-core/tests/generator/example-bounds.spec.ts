/**
 * Specs for the bounds of the example walk (issue 49). A contract is
 * untrusted input: a schema that refers to itself, a `pattern` that
 * backtracks without end, or an absurd `minItems` must neither hang nor throw
 * while an `@example` is built. Each hostile input has to come back within a
 * second, and the scalar repairs have to stay valid at their edges.
 */
import { expect, it } from '@effect/vitest'
import { conformExample } from '../../src/generator/generate/exampleConformance'
import type { ExampleContext } from '../../src/generator/generate/exampleConformance.types'
import { isBoundedPattern } from '../../src/generator/generate/exampleLimits'
import { samplePattern } from '../../src/generator/generate/examplePattern'
import { placeholderHint } from '../../src/generator/generate/examplePlaceholder'
import {
  conformNumber,
  conformString,
} from '../../src/generator/generate/exampleScalars'
import type { ContractNode } from '../../src/generator/generate/operationContract.types'

/** Longest a hostile input may take, in milliseconds. */
const quick = 1000

/**
 * Build a walk context over a contract, with a sampler that has no value.
 * @param document - Contract the `$ref` pointers resolve in.
 * @returns The context `conformExample` takes.
 */
const contextOf = (document: ContractNode): ExampleContext => ({
  document,
  resample: () => undefined,
})

/**
 * Time a synchronous call.
 * @param run - The call under test.
 * @returns Its result and how long it took in milliseconds.
 */
const timed = <A>(run: () => A): readonly [A, number] => {
  const started = performance.now()
  const result = run()
  return [result, performance.now() - started]
}

it('does not follow an allOf that refers back to its own schema', () => {
  const self = { $ref: '#/components/schemas/Loop' }
  const document: ContractNode = {
    components: {
      schemas: {
        Loop: { type: 'object', allOf: [self, self, self, self] },
        Tree: {
          type: 'object',
          properties: {
            name: { type: 'string', minLength: 3 },
            children: {
              type: 'array',
              items: { $ref: '#/components/schemas/Tree' },
            },
          },
        },
      },
    },
  }
  const [looped, loopTime] = timed(() =>
    conformExample(contextOf(document), self, { id: 1 }),
  )
  expect(looped).toEqual({ id: 1 })
  expect(loopTime).toBeLessThan(quick)
  const tree = { name: 'a', children: [{ name: 'b', children: [] }] }
  expect(
    conformExample(
      contextOf(document),
      { $ref: '#/components/schemas/Tree' },
      tree,
    ),
  ).toEqual({ name: 'aaa', children: [{ name: 'b', children: [] }] })
})

it('never runs a pattern that can backtrack without bound', () => {
  const hostile = '^(a|a){24}$x'
  expect(isBoundedPattern(hostile)).toBe(false)
  expect(isBoundedPattern('^(a+)+$')).toBe(false)
  expect(isBoundedPattern(`^${'[a-z]'.repeat(120)}$`)).toBe(false)
  expect(isBoundedPattern('^AC[0-9a-fA-F]{32}$')).toBe(true)
  expect(isBoundedPattern('^(Mon|Tue), \\d{2} (Jan|Feb)?$')).toBe(true)
  const [value, elapsed] = timed(() =>
    conformString({ type: 'string', pattern: hostile }, 'a'.repeat(40)),
  )
  expect(placeholderHint(value)).toBe(`string matching ${hostile}`)
  expect(samplePattern(hostile)).toBeUndefined()
  expect(elapsed).toBeLessThan(quick)
})

it('clamps minItems and minLength fills and ignores values that are not counts', () => {
  const context = contextOf({})
  const list = (minItems: number) =>
    timed(() => conformExample(context, { type: 'array', minItems }, ['a']))
  const [fractional] = list(2.5)
  const [huge, hugeTime] = list(5e9)
  expect(fractional).toEqual(['a'])
  expect(huge).toEqual(Array(8).fill('a'))
  expect(hugeTime).toBeLessThan(quick)
  const [text, textTime] = timed(() =>
    conformString({ type: 'string', minLength: 5e9 }, 'ab'),
  )
  expect(placeholderHint(text)).toBe('string accepted by the schema')
  expect(textTime).toBeLessThan(quick)
  expect(conformString({ type: 'string', minLength: 2.5 }, 'abc')).toBe('abc')
})

it('keeps an item that is itself an array as one item', () => {
  const grid = { type: 'array', items: { type: 'array', minItems: 2 } }
  expect(conformExample(contextOf({}), grid, [[1], [2, 3]])).toEqual([
    [1, 1],
    [2, 3],
  ])
})

it('fills a uniqueItems array with distinct items or leaves a placeholder', () => {
  const context = contextOf({})
  const tags = { type: 'array', minItems: 3, uniqueItems: true }
  expect(
    conformExample(context, { ...tags, items: { type: 'string' } }, ['a', 'a']),
  ).toEqual(['a', 'a-2', 'a-3'])
  expect(
    conformExample(context, { ...tags, items: { type: 'integer' } }, [7]),
  ).toEqual([7, 8, 9])
  const fixed = { type: 'string', enum: ['only'] }
  expect(
    placeholderHint(
      conformExample(context, { ...tags, items: fixed }, ['only']),
    ),
  ).toBe('array of at least 3 distinct items')
})

it('keeps scalar repairs valid at their edges', () => {
  expect(conformNumber({ type: 'integer', maximum: 5.5 }, 9, true)).toBe(5)
  expect(conformNumber({ type: 'integer', minimum: 1.2 }, 0, true)).toBe(2)
  expect(conformNumber({ type: 'number', multipleOf: 0.1 }, 0.25, false)).toBe(
    0.3,
  )
  expect(conformNumber({ type: 'number', multipleOf: 0.1 }, 0.3, false)).toBe(
    0.3,
  )
  expect(conformNumber({ type: 'integer', multipleOf: 5 }, 12, true)).toBe(15)
  const cut = conformString({ type: 'string', maxLength: 2 }, 'a😀b')
  expect(cut).toBe('a')
  expect(conformString({ type: 'string', maxLength: 3 }, 'a😀b')).toBe('a😀')
})
