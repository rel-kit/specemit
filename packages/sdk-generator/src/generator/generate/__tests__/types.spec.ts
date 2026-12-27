import { describe, expect, it } from 'vitest'

import { TypeScriptFile } from '../../compiler'
import { createTestConfig } from './mocks'
import { generateTypes } from '../types'

describe('generateTypes', () => {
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

    const client: Parameters<typeof generateTypes>[0]['client'] = {
      models: [
        {
          $refs: [],
          base: 'User',
          description: null,
          enum: [],
          enums: [],
          export: 'interface',
          imports: [],
          in: '',
          isDefinition: true,
          isNullable: false,
          isReadOnly: false,
          isRequired: false,
          link: null,
          meta: {
            $ref: '#/components/schemas/User',
            name: 'User',
          },
          name: 'User',
          properties: [],
          template: null,
          type: 'User',
        },
      ],
      server: 'http://localhost:8080',
      services: [],
      types: {},
      version: 'v1',
    }

    const files = {
      types: new TypeScriptFile({
        dir: '/',
        name: 'models.ts',
      }),
    }

    await generateTypes({
      config,
      client,
      files,
    })

    expect(files.types.getName()).toBe('models.gen.ts')
    expect(files.types.toString()).toContain('export type User')
  })
})
