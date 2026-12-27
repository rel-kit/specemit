/**
 * The approved positive parity entries: each names a fixture under
 * `fixtures/`, a stable id and the SDK user configuration it is generated
 * with. `parityRunner.ts` regenerates them against `baseline.json`, and the
 * Node-versus-Bun platform spec in `tests/platform` reuses the same list. This
 * module has no runtime-specific imports, so both Bun and Node test runners
 * can load it.
 */
import type { ClientName, PositiveParityEntry } from './parityRunner.types'
import type { UserConfig } from '../../src/types/config'

/**
 * Base package used by regression verification.
 */
const basePackage = {
  name: '@demo/parity-sdk',
  private: true,
} as const

/**
 * Sdk config for regression verification.
 * @param client - Parsed generator client whose model and operation identities are preserved.
 * @param overrides - Explicit caller overrides applied to the existing defaults.
 * @returns The `Omit<ClientConfig, "output" | "input">` result.
 */
const sdkConfig = (
  client: ClientName,
  overrides: Omit<UserConfig, 'client' | 'input' | 'output'> = {},
): Omit<UserConfig, 'input' | 'output'> => ({
  client,
  includeTests: false,
  outputLanguage: 'typescript',
  package: basePackage,
  ...overrides,
})

/**
 * Positive parity entries used by regression verification.
 */
export const positiveParityEntries: readonly PositiveParityEntry[] = [
  {
    configIdentity: { client: 'fetch', fixture: 'petstore-v2' },
    fixture: 'petstore.json',
    id: 'v2-fetch',
    userConfig: sdkConfig('fetch'),
  },
  {
    configIdentity: { client: 'fetch', fixture: 'petstore-v3' },
    fixture: 'petstore-v3.json',
    id: 'v3-fetch',
    userConfig: sdkConfig('fetch'),
  },
  {
    configIdentity: { client: 'fetch', fixture: 'articles-v3' },
    fixture: 'articles-v3.json',
    id: 'independent-articles-fetch',
    userConfig: sdkConfig('fetch'),
  },
  {
    configIdentity: { client: 'fetch', fixture: 'uspto-v3' },
    fixture: 'uspto-v3.json',
    id: 'independent-uspto-fetch',
    userConfig: sdkConfig('fetch'),
  },
  {
    configIdentity: {
      client: 'fetch',
      fixture: 'petstore-expanded-v3',
      typesDates: 'types+transform',
    },
    fixture: 'petstore-expanded-v3.json',
    id: 'expanded-fetch-types-transform',
    userConfig: sdkConfig('fetch', {
      types: {
        dates: 'types+transform',
      },
    }),
  },
  {
    configIdentity: {
      client: 'fetch',
      fixture: 'upload-docs-demo-v3',
      uploadFormat: 'json',
    },
    fixture: 'upload-docs-demo-v3.json',
    id: 'docs-upload-json',
    userConfig: sdkConfig('fetch', {
      package: {
        name: '@demo/upload-docs-sdk',
        private: true,
      },
      services: {
        asClass: false,
        export: true,
        operationId: true,
      },
    }),
  },
  {
    configIdentity: {
      client: 'fetch',
      fixture: 'upload-docs-demo-v3',
      uploadFormat: 'yaml',
    },
    fixture: 'upload-docs-demo-v3.yaml',
    id: 'docs-upload-yaml',
    userConfig: sdkConfig('fetch', {
      package: {
        name: '@demo/upload-docs-sdk',
        private: true,
      },
      services: {
        asClass: false,
        export: true,
        operationId: true,
      },
    }),
  },
  {
    configIdentity: { client: 'axios', fixture: 'petstore-v3' },
    fixture: 'petstore-v3.json',
    id: 'v3-axios',
    userConfig: sdkConfig('axios'),
  },
  {
    configIdentity: { client: 'angular', fixture: 'petstore-v3' },
    fixture: 'petstore-v3.json',
    id: 'v3-angular',
    userConfig: sdkConfig('angular'),
  },
  {
    configIdentity: { client: 'node', fixture: 'petstore-v3' },
    fixture: 'petstore-v3.json',
    id: 'v3-node',
    userConfig: sdkConfig('node'),
  },
  {
    configIdentity: { client: 'xhr', fixture: 'petstore-v3' },
    fixture: 'petstore-v3.json',
    id: 'v3-xhr',
    userConfig: sdkConfig('xhr'),
  },
  {
    configIdentity: {
      client: 'fetch',
      fixture: 'petstore-v3',
      outputLanguage: 'javascript',
    },
    fixture: 'petstore-v3.json',
    id: 'v3-fetch-javascript',
    userConfig: sdkConfig('fetch', {
      outputLanguage: 'javascript',
    }),
  },
  {
    configIdentity: {
      client: 'fetch',
      fixture: 'petstore-v3',
      includeTests: true,
    },
    fixture: 'petstore-v3.json',
    id: 'v3-fetch-include-tests',
    userConfig: sdkConfig('fetch', {
      includeTests: true,
    }),
  },
]
