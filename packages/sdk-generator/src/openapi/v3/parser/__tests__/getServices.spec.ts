import { describe, expect, it } from 'vitest'

import type { ParserOptions } from '../../../../types/config'
import { getServices } from '../getServices'

describe('getServices', () => {
  it('should create a unnamed service if tags are empty', () => {
    const options = {
      client: {
        name: 'fetch',
      },
      debug: false,
      services: {
        operationId: true,
      },
      types: {},
    } as ParserOptions

    const services = getServices({
      openApi: {
        info: {
          title: 'x',
          version: '1',
        },
        openapi: '3.0.0',
        paths: {
          '/api/trips': {
            get: {
              responses: {
                200: {
                  description: 'x',
                },
                default: {
                  description: 'default',
                },
              },
              tags: [],
            },
          },
        },
      },
      options,
      types: {},
    })

    expect(services).toHaveLength(1)
    expect(services[0].name).toEqual('Default')
  })
})
