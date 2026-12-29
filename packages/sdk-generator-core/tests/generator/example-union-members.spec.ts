/**
 * Unit cases for how the example walk picks and repairs a `oneOf` member
 * (issue 60 follow-up), run against `conformExample` directly:
 *
 * - a discriminator with no `mapping`, where the tag is the schema name, and
 *   one whose `mapping` values are bare schema names, both name the member;
 * - members composed with `allOf` are told apart by what their parts
 *   require, so a cat example does not gain the dog's required property;
 * - the discriminator property and a property the chosen member fixes are
 *   never removed, a property another member declares with a different type
 *   is kept, and an example that fits no member keeps the author's values;
 * - three unions of two hundred members nested in each other come back
 *   quickly, because every member looked at is charged to the node budget.
 */
import { expect, it } from '@effect/vitest'
import { conformExample } from '../../src/generator/generate/exampleConformance'
import type { ExampleContext } from '../../src/generator/generate/exampleConformance.types'
import type {
  ContractNode,
  ContractValue,
} from '../../src/generator/generate/operationContract.types'

/** Pointer prefix of the component schemas. */
const schemas = '#/components/schemas/'

/**
 * Build a walk context whose sampler knows booleans and strings.
 * @param components - Component schemas the `$ref` pointers resolve in.
 * @returns The context `conformExample` takes.
 */
const contextOf = (components: ContractNode): ExampleContext => ({
  document: { components: { schemas: components } },
  resample: (schema) => {
    if (schema.type === 'boolean') return true
    return schema.type === 'string' ? 'string' : undefined
  },
})

/**
 * Describe an object schema.
 * @param required - Names of its required properties.
 * @param properties - Its property schemas.
 * @returns The schema node.
 */
const objectOf = (
  required: readonly string[],
  properties: ContractNode,
): ContractNode => ({ type: 'object', required: [...required], properties })

/** A cat and a dog told apart by one required boolean each. */
const pets: ContractNode = {
  Cat: objectOf(['petType', 'meow'], {
    petType: { type: 'string' },
    meow: { type: 'boolean' },
  }),
  Dog: objectOf(['petType', 'bark'], {
    petType: { type: 'string' },
    bark: { type: 'boolean' },
  }),
}

/** `oneOf` over the dog and the cat, dog first. */
const petMembers = [{ $ref: `${schemas}Dog` }, { $ref: `${schemas}Cat` }]

/**
 * Conform a value to a schema over some components.
 * @param components - Component schemas.
 * @param schema - Schema of the value.
 * @param value - Example value.
 * @returns What the walk returns.
 */
const conform = (
  components: ContractNode,
  schema: ContractNode,
  value: ContractValue,
) => conformExample(contextOf(components), schema, value)

it('follows a discriminator that has no mapping by schema name', () => {
  const union = {
    oneOf: petMembers,
    discriminator: { propertyName: 'petType' },
  }
  expect(conform(pets, union, { petType: 'Cat' })).toEqual({
    petType: 'Cat',
    meow: true,
  })
})

it('follows a mapping whose values are bare schema names', () => {
  const union = {
    oneOf: petMembers,
    discriminator: { propertyName: 'petType', mapping: { c: 'Cat', d: 'Dog' } },
  }
  expect(conform(pets, union, { petType: 'c' })).toEqual({
    petType: 'c',
    meow: true,
  })
  expect(conform(pets, union, { petType: 'd' })).toEqual({
    petType: 'd',
    bark: true,
  })
})

it('tells allOf-composed members apart by what their parts require', () => {
  const base = objectOf(['petType'], { petType: { type: 'string' } })
  const composed = (name: string): ContractNode => ({
    allOf: [
      { $ref: `${schemas}Pet` },
      objectOf([name], { [name]: { type: 'boolean' } }),
    ],
  })
  const components = { Pet: base, Cat: composed('meow'), Dog: composed('bark') }
  const example = { petType: 'Cat', meow: true }
  expect(conform(components, { oneOf: petMembers }, example)).toEqual(example)
})

it('never removes the discriminator or a property the member fixes', () => {
  const tagged = { type: 'object', properties: { kind: { const: 'a' } } }
  const other = objectOf(['kind'], { kind: { type: 'string' } })
  const example = { kind: 'a', x: 'y' }
  const discriminated = {
    oneOf: [tagged, other],
    discriminator: { propertyName: 'kind' },
  }
  expect(conform({}, discriminated, example)).toEqual(example)
  expect(conform({}, { oneOf: [tagged, other] }, example)).toEqual(example)
})

it('keeps a property another member requires with a different type', () => {
  const byName = objectOf(['name'], { name: { type: 'string' } })
  const byCount = objectOf(['count'], {
    count: { type: 'integer' },
    name: { type: 'string' },
  })
  const example = { name: 'n', count: 'many' }
  expect(conform({}, { oneOf: [byName, byCount] }, example)).toEqual(example)
})

it('keeps the author values when the example fits no member', () => {
  const first = objectOf(['a', 'z'], { a: {}, b: {}, z: { type: 'string' } })
  const second = objectOf(['b', 'z'], { a: {}, b: {}, z: { type: 'string' } })
  expect(conform({}, { oneOf: [first, second] }, { a: '1', b: '2' })).toEqual({
    a: '1',
    b: '2',
    z: 'string',
  })
})

it('still drops what makes a second member match a clear choice', () => {
  const shared = { a: { type: 'string' }, b: { type: 'string' } }
  const union = { oneOf: [objectOf(['a'], shared), objectOf(['b'], shared)] }
  expect(conform({}, union, { a: '1', b: '2' })).toEqual({ a: '1' })
})

it('returns quickly from three chained unions of 200 members', () => {
  const many = (member: (index: number) => ContractNode): ContractNode => ({
    oneOf: Array.from({ length: 200 }, (_item, index) => member(index)),
  })
  const components = {
    Outer: many(() => ({ $ref: `${schemas}Middle` })),
    Middle: many(() => ({ $ref: `${schemas}Inner` })),
    Inner: many((index) => objectOf([`p${index}`], {})),
  }
  const started = performance.now()
  const result = conform(components, { $ref: `${schemas}Outer` }, { q: 1 })
  expect(performance.now() - started).toBeLessThan(500)
  expect(result).toEqual({ q: 1 })
})
