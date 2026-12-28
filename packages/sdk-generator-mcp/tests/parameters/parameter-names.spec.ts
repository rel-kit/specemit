/**
 * Spec for `disambiguateParameterNames`: unambiguous parameters are returned
 * untouched, operator suffixes are spelled out, the location and then a
 * number break remaining ties, and the result does not depend on anything but
 * the parameters themselves.
 */
import { describe, expect, it } from '@effect/vitest'
import { mcpInputName } from '@specemit/sdk-generator-shared/generator/artifact-workflows/mcp-input-names'
import { disambiguateParameterNames } from '../../src/generator/artifact-workflows/mcp-parameter-names'

/**
 * A query parameter with a string schema.
 * @param name - Wire name.
 * @param location - OpenAPI location; defaults to `query`.
 * @returns The parameter object.
 */
const parameter = (name: string, location = 'query') => ({
  name,
  in: location,
  schema: { type: 'string' },
})

describe('disambiguateParameterNames', () => {
  it('returns unambiguous parameters as the same objects', () => {
    const parameters = [parameter('petId', 'path'), parameter('status')]
    const result = disambiguateParameterNames(parameters)
    expect(result.renames).toEqual([])
    expect(result.parameters[0]).toBe(parameters[0])
    expect(result.parameters[1]).toBe(parameters[1])
  })

  it('spells out comparison suffixes and keeps the wire names', () => {
    const result = disambiguateParameterNames(
      ['Date', 'Date<', 'Date>', 'Date<=', 'Date>=', 'Date!='].map((name) =>
        parameter(name),
      ),
    )
    expect(result.parameters.map(mcpInputName)).toEqual([
      'date',
      'dateLt',
      'dateGt',
      'dateLte',
      'dateGte',
      'dateNe',
    ])
    expect(result.parameters.map((item) => item.name)).toEqual([
      'Date',
      'Date<',
      'Date>',
      'Date<=',
      'Date>=',
      'Date!=',
    ])
  })

  it('uses the location, then a number, for names that spell the same', () => {
    const result = disambiguateParameterNames([
      parameter('id', 'path'),
      parameter('id'),
      parameter('Id'),
      parameter('ID'),
    ])
    expect(result.parameters.map(mcpInputName)).toEqual([
      'id',
      'idQuery',
      'id2',
      'id3',
    ])
  })

  it('never gives a renamed parameter an unambiguous parameter’s name', () => {
    const result = disambiguateParameterNames([
      parameter('page'),
      parameter('Page'),
      parameter('pageQuery'),
    ])
    expect(result.parameters.map(mcpInputName)).toEqual([
      'page',
      'page2',
      'pageQuery',
    ])
  })
})
