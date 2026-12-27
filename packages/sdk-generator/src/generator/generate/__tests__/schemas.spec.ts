import { describe, expect, it } from 'vitest'

import { TypeScriptFile } from '../../compiler'
import { generateSchemas } from '../schemas'
import { createTestConfig, openApi } from './mocks'

describe('generateSchemas', () => {
  it('renders deterministic source text', async () => {
    const config = createTestConfig({
      client: {
        name: 'fetch',
      },
      configFile: '',
      debug: false,
      dryRun: false,
      exportCore: true,
      input: '',
      name: 'AppClient',
      output: {
        path: '',
      },
      plugins: [],
      schemas: {},
      services: {},
      types: {
        enums: 'javascript',
      },
      useOptions: true,
    })

    if ('openapi' in openApi) {
      openApi.components = {
        schemas: {
          foo: {
            type: 'object',
          },
        },
      }
    }

    const file = new TypeScriptFile({
      dir: '/',
      name: 'schemas.ts',
    })

    await generateSchemas({ config, file, openApi })

    expect(file.getName()).toBe('schemas.gen.ts')
    expect(file.toString()).toContain('export const $foo')
  })
})
