import { vi } from 'vitest'

import type { OpenApi } from '../../../openapi'
import type { Config, MutableConfig } from '../../../types/config'
import { freezeConfig } from '../../../utils/core/config'
import type { Templates } from '../utils/handlebars'

/**
 * Mock templates used by SDK generation.
 */
export const mockTemplates: Templates = {
  client: vi.fn().mockReturnValue('client'),
  core: {
    apiError: vi.fn().mockReturnValue('apiError'),
    apiRequestOptions: vi.fn().mockReturnValue('apiRequestOptions'),
    apiResult: vi.fn().mockReturnValue('apiResult'),
    baseHttpRequest: vi.fn().mockReturnValue('baseHttpRequest'),
    cancelablePromise: vi.fn().mockReturnValue('cancelablePromise'),
    httpRequest: vi.fn().mockReturnValue('httpRequest'),
    request: vi.fn().mockReturnValue('request'),
    settings: vi.fn().mockReturnValue('settings'),
  },
}

/**
 * Open api used by SDK generation.
 */
export const openApi: OpenApi = {
  info: {
    title: '',
    version: '',
  },
  openapi: '',
  paths: {},
  swagger: '',
}

/**
 * Build test config while retaining the SDK generation conventions.
 * @param overrides - Explicit caller overrides applied to the existing defaults.
 * @returns The computed result under the existing SDK generation contract.
 */
export const createTestConfig = (
  overrides: Partial<MutableConfig> = {},
): Config => {
  const base: MutableConfig = {
    client: { inline: false, name: 'fetch' },
    configFile: '',
    debug: false,
    dryRun: false,
    exportCore: true,
    generationOptions: {
      includeTests: { requested: undefined, value: false },
      outputLanguage: { issues: [], requested: undefined, value: 'typescript' },
    },
    includeTests: false,
    input: '',
    output: { format: false, lint: false, path: '' },
    outputLanguage: 'typescript',
    package: undefined,
    plugins: [],
    request: undefined,
    schemas: { export: true, type: 'json' },
    services: {
      asClass: false,
      export: true,
      name: '{{name}}Service',
      operationId: true,
      response: 'body',
    },
    types: {
      dates: false,
      enums: false,
      export: true,
      name: 'preserve',
      tree: true,
    },
    useOptions: true,
  }

  return freezeConfig({
    ...base,
    ...overrides,
    client: { ...base.client, ...overrides.client },
    generationOptions: {
      ...base.generationOptions,
      ...overrides.generationOptions,
    },
    output: { ...base.output, ...overrides.output },
    package: overrides.package,
    schemas: { ...base.schemas, ...overrides.schemas },
    services: { ...base.services, ...overrides.services },
    types: { ...base.types, ...overrides.types },
  })
}
