import { describe, expect, it } from 'vitest'

import type { ParserOptions } from '../../../../types/config'
import { reservedWordsRegExp } from '../../../../utils/core/reservedWords'
import { getType } from '../../../common/parser/type'
import { getModel, getUnsupportedOpenApiIssues } from '../getModel'

/**
 * Options used by openapi parsing.
 */
const options = {
  client: { name: 'fetch' },
  debug: false,
  services: {},
  types: {},
} as ParserOptions

/**
 * Open api used by openapi parsing.
 */
const openApi = {
  components: {
    schemas: {
      CompositionWithAny: {
        description:
          "This is a model with one property with a 'any of' relationship where the options are not $ref",
        properties: {
          propA: {
            anyOf: [
              {
                $ref: '#/components/schemas/Enum1',
              },
              {
                $ref: '#/components/schemas/ConstValue',
              },
              {
                type: 'null',
              },
            ],
          },
        },
        type: 'object',
      },
      CompositionWithAnyOfAndNull: {
        description:
          "This is a model with one property with a 'any of' relationship where the options are not $ref",
        properties: {
          propA: {
            anyOf: [
              {
                items: {
                  anyOf: [
                    {
                      $ref: '#/components/schemas/Enum1',
                    },
                    {
                      $ref: '#/components/schemas/ConstValue',
                    },
                  ],
                },
                type: 'array',
              },
              {
                type: 'null',
              },
            ],
          },
        },
        type: 'object',
      },
      ConstValue: {
        const: 'ConstValue',
        type: 'string',
      },
      Enum1: {
        enum: ['Bird', 'Dog'],
        type: 'string',
      },
      SchemaWithNullProperty: {
        properties: {
          extraNote: null,
        },
        type: 'object',
      },
    },
  },
  info: {
    title: 'dummy',
    version: '1.0',
  },
  openapi: '3.0',
  paths: {},
  servers: [
    {
      url: 'https://localhost:8080/api',
    },
  ],
}

describe('getModel', () => {
  it('Parses any of', () => {
    const definition = openApi.components.schemas.CompositionWithAnyOfAndNull
    const definitionType = getType({
      options,
      type: 'CompositionWithAnyOfAndNull',
    })
    const model = getModel({
      definition,
      isDefinition: true,
      meta: {
        $ref: '',
        name: definitionType.base.replace(reservedWordsRegExp, '_$1'),
      },
      openApi,
      options,
      types: {},
    })
    expect(model.properties[0].properties.length).toBe(2)
  })

  it('Parses any of 2', () => {
    const definition = openApi.components.schemas.CompositionWithAny
    const definitionType = getType({ options, type: 'CompositionWithAny' })
    const model = getModel({
      definition,
      isDefinition: true,
      meta: {
        $ref: '',
        name: definitionType.base.replace(reservedWordsRegExp, '_$1'),
      },
      openApi,
      options,
      types: {},
    })
    expect(model.properties[0].properties.length).toBe(3)
  })

  it('parses null property schemas as nullable unknown properties', () => {
    const definition = openApi.components.schemas.SchemaWithNullProperty
    const definitionType = getType({
      options,
      type: 'SchemaWithNullProperty',
    })
    const model = getModel({
      definition: definition as never,
      isDefinition: true,
      meta: {
        $ref: '',
        name: definitionType.base.replace(reservedWordsRegExp, '_$1'),
      },
      openApi: openApi as never,
      options,
      types: {},
    })

    expect(model.properties[0]).toMatchObject({
      base: 'unknown',
      isNullable: true,
      name: 'extraNote',
      type: 'unknown',
    })
  })

  it('reports JSON Schema not as a non-blocking warning', () => {
    const issues = getUnsupportedOpenApiIssues({
      ...openApi,
      components: {
        schemas: {
          NotString: {
            not: { type: 'string' },
          },
        },
      },
      openapi: '3.1.0',
    } as never)

    expect(issues).toContainEqual(
      expect.objectContaining({
        blocking: false,
        severity: 'warning',
        code: 'unsupported-schema-feature',
        sourceLocation: expect.objectContaining({
          pointer: '/components/schemas/NotString/not',
          schemaName: 'NotString',
        }),
      }),
    )
  })
})
