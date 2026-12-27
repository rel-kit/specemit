import { beforeEach, describe, expect, it } from 'vitest'

import { createCoreArtifacts } from '../core'
import { createTestConfig, mockTemplates } from './mocks'

describe('generateCore', () => {
  let templates: Parameters<typeof createCoreArtifacts>[1]
  beforeEach(() => {
    templates = mockTemplates
  })

  it('renders deterministic core artifacts', async () => {
    const client: Parameters<typeof createCoreArtifacts>[0] = {
      models: [],
      server: 'http://localhost:8080',
      services: [],
      types: {},
      version: '1.0',
    }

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

    const artifacts = createCoreArtifacts(client, templates, config)

    expect(
      artifacts.map((artifact) => [artifact.path, artifact.content]),
    ).toEqual(
      expect.arrayContaining([
        ['core/OpenAPI.ts', 'settings'],
        ['core/ApiError.ts', 'apiError'],
        ['core/ApiRequestOptions.ts', 'apiRequestOptions'],
        ['core/ApiResult.ts', 'apiResult'],
        ['core/CancelablePromise.ts', 'cancelablePromise'],
        ['core/request.ts', 'request'],
      ]),
    )
  })

  it('uses client server value for base', async () => {
    const client: Parameters<typeof createCoreArtifacts>[0] = {
      models: [],
      server: 'http://localhost:8080',
      services: [],
      types: {},
      version: '1.0',
    }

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

    createCoreArtifacts(client, templates, config)

    expect(templates.core.settings).toHaveBeenCalledWith({
      $config: config,
      httpRequest: 'FetchHttpRequest',
      server: 'http://localhost:8080',
      version: '1.0',
    })
  })

  it('uses custom value for base', async () => {
    const client: Parameters<typeof createCoreArtifacts>[0] = {
      models: [],
      server: 'http://localhost:8080',
      services: [],
      types: {},
      version: '1.0',
    }

    const config = createTestConfig({
      base: 'foo',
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

    createCoreArtifacts(client, templates, config)

    expect(templates.core.settings).toHaveBeenCalledWith({
      $config: config,
      httpRequest: 'FetchHttpRequest',
      server: 'foo',
      version: '1.0',
    })
  })
})
