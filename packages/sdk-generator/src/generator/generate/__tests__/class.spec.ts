import { describe, expect, it } from 'vitest'

import { createClientClassArtifact } from '../class'
import { createTestConfig, mockTemplates } from './mocks'

describe('generateClientClass', () => {
  it('renders a deterministic client class artifact', async () => {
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

    const client: Parameters<typeof createClientClassArtifact>[0] = {
      models: [],
      server: 'http://localhost:8080',
      services: [],
      types: {},
      version: 'v1',
    }

    const artifact = createClientClassArtifact(client, mockTemplates, config)

    expect(artifact).toMatchObject({
      content: 'client',
      kind: 'source',
      path: 'AppClient.ts',
    })
  })
})
