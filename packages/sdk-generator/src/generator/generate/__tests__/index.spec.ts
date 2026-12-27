import { describe, expect, it } from 'vitest'

import { TypeScriptFile } from '../../compiler'
import { createTestConfig } from './mocks'
import { generateIndexFile } from '../indexFile'

describe('generateIndexFile', () => {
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

    const files: Parameters<typeof generateIndexFile>[0]['files'] = {
      index: new TypeScriptFile({
        dir: '/',
        name: 'index.ts',
      }),
      schemas: new TypeScriptFile({
        dir: '/',
        name: 'schemas.ts',
      }),
      services: new TypeScriptFile({
        dir: '/',
        name: 'services.ts',
      }),
      types: new TypeScriptFile({
        dir: '/',
        name: 'models.ts',
      }),
    }

    await generateIndexFile({ config, files })

    expect(files.index.getName()).toBe('index.ts')
    expect(files.index.toString()).toContain(
      "export { request } from './core/request';",
    )
  })
})
