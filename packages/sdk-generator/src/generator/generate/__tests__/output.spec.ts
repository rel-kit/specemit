import { describe, expect, it } from 'vitest'

import { generateOutput } from '../output'
import { createTestConfig, mockTemplates, openApi } from './mocks'

describe('generateOutput', () => {
  /**
   * Generate ordered SDK clients through c12 configuration and an invocation-owned Effect runtime.
   * @returns The `import("packages/sdk-generator-shared/src/index").Client` result.
   */
  const createClient = (): Parameters<typeof generateOutput>[1] => ({
    models: [],
    server: 'http://localhost:8080',
    services: [],
    types: {},
    version: 'v1',
  })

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
      format: 'prettier',
      path: './dist',
    },
    plugins: [],
    schemas: {},
    services: {},
    types: {
      enums: 'javascript',
    },
    useOptions: false,
  })

  it('plans deterministic artifact manifests without filesystem writes', async () => {
    const manifest = await generateOutput(
      openApi,
      createClient(),
      mockTemplates,
      config,
    )

    expect(manifest.artifacts.length).toBeGreaterThan(0)
    expect(manifest.artifacts.map((artifact) => artifact.path)).toContain(
      'core/OpenAPI.ts',
    )
  })

  it('returns equal frozen manifests for equal parsed values and options', async () => {
    const first = await generateOutput(
      openApi,
      createClient(),
      mockTemplates,
      config,
    )
    const second = await generateOutput(
      openApi,
      createClient(),
      mockTemplates,
      config,
    )

    expect(second).toEqual(first)
    expect(Object.isFrozen(first)).toBe(true)
    expect(Object.isFrozen(first.artifacts)).toBe(true)
  })
})
