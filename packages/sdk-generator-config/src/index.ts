import type { C12Module, ConfigurationServiceShape } from './index.types'
export type { ConfigurationServiceShape } from './index.types'
import { observeOperation } from '@specemit/sdk-generator-shared/observability'
import path from 'node:path'
import { createRequire } from 'node:module'
import * as Context from 'effect/Context'
import * as Effect from 'effect/Effect'
import * as Layer from 'effect/Layer'
import {
  ConfigError,
  hasGeneratorErrorTag,
  toGeneratorErrorMessage,
} from '@specemit/sdk-generator-shared/generator/effect-core/GeneratorErrors'
import { createUnsupportedOutputLanguageIssue } from '@specemit/sdk-generator-shared/generator/generate/issues'
import type {
  ClientConfig,
  Config,
  MutableConfig,
  UserConfig,
} from '@specemit/sdk-generator-shared/types/config'
import {
  freezeConfig,
  isStandaloneClient,
} from '@specemit/sdk-generator-shared/utils/core/config'

/**
 * Resolve c12 lazily through the native module loader.
 * @returns The installed c12 module wrapped in a resolved Promise.
 * @throws An exception from native module resolution when c12 is unavailable.
 */
const importConfigLoader = (): Promise<C12Module> =>
  // Keep c12/mlly out of Next route bundles; only config-file loading needs it.
  Promise.resolve(createRequire(import.meta.url)('c12') as C12Module)

/**
 * Supported clients used by configuration normalization.
 */
const supportedClients = ['angular', 'axios', 'fetch', 'node', 'xhr'] as const

/**
 * Narrow a target name to the five supported SDK clients.
 * @param client - Unvalidated client-name string.
 * @returns True for angular, axios, fetch, node or xhr; false otherwise.
 */
const isSupportedClient = (
  client: string,
): client is (typeof supportedClients)[number] =>
  supportedClients.includes(client as (typeof supportedClients)[number])

/**
 * Resolve shorthand client options, defaulting to fetch and rejecting unsupported target names.
 * @param userConfig - Programmatic overrides and callbacks merged with executable c12 discovery.
 * @returns The selected target and inline setting, defaulting to fetch and external client imports.
 * @throws ConfigError when the configured client name is unsupported.
 */
const getClient = (userConfig: ClientConfig): MutableConfig['client'] => {
  let client: MutableConfig['client'] = {
    inline: false,
    name: 'fetch',
  }
  if (typeof userConfig.client === 'string') {
    client.name = userConfig.client
  } else {
    client = {
      ...client,
      ...userConfig.client,
    }
  }
  if (!isSupportedClient(client.name)) {
    throw new ConfigError({
      cause: client.name,
      message: `Unsupported SDK client "${client.name}". Supported clients: ${supportedClients.join(', ')}`,
      reason: 'config-validation-failed',
      stage: 'configuration',
    })
  }
  return client
}

/**
 * Resolve output shorthand while retaining disabled formatter and linter defaults.
 * @param userConfig - Programmatic overrides and callbacks merged with executable c12 discovery.
 * @returns Output path and formatter/linter settings, both processors disabled unless explicitly enabled.
 */
const getOutput = (userConfig: ClientConfig): MutableConfig['output'] => {
  let output: MutableConfig['output'] = {
    format: false,
    lint: false,
    path: '',
  }
  if (typeof userConfig.output === 'string') {
    output.path = userConfig.output
  } else {
    output = {
      ...output,
      ...userConfig.output,
    }
  }
  return output
}

/**
 * Merge generated package defaults, honoring disabled metadata and a configured package name.
 * @param userConfig - Programmatic overrides and callbacks merged with executable c12 discovery.
 * @returns Merged package metadata with the supplied name, or undefined when package emission is disabled.
 */
const getPackageMetadata = (
  userConfig: ClientConfig,
): MutableConfig['package'] => {
  if (userConfig.package === false) {
    return undefined
  }

  const metadata: NonNullable<MutableConfig['package']> = {
    entrypoint: './index.ts',
    private: true,
    type: 'module',
    types: './index.ts',
    version: '0.0.0',
  }

  if (typeof userConfig.package === 'object') {
    Object.assign(metadata, userConfig.package)
  }

  if (!metadata.name && userConfig.name) {
    metadata.name = userConfig.name
  }

  return metadata
}

/**
 * Normalize output language and test emission while retaining unsupported-language diagnostics.
 * @param userConfig - Programmatic overrides and callbacks merged with executable c12 discovery.
 * @returns Requested and effective language/test settings, including a blocking issue for an unsupported language.
 */
const getGenerationOptions = (
  userConfig: ClientConfig,
): MutableConfig['generationOptions'] => {
  const outputLanguage = userConfig.outputLanguage ?? 'typescript'
  const outputLanguageIssues =
    outputLanguage === 'typescript' || outputLanguage === 'javascript'
      ? []
      : [createUnsupportedOutputLanguageIssue({ value: outputLanguage })]

  return {
    includeTests: {
      requested: userConfig.includeTests,
      value: userConfig.includeTests ?? false,
    },
    outputLanguage: {
      issues: outputLanguageIssues,
      requested: userConfig.outputLanguage,
      value: outputLanguageIssues.length ? 'typescript' : outputLanguage,
    },
  }
}

/**
 * Normalize plugin-name shorthand while retaining order and existing plugin option objects.
 * @param userConfig - Programmatic overrides and callbacks merged with executable c12 discovery.
 * @returns Plugins in caller order, expanding string names and retaining existing option objects.
 */
const getPlugins = (userConfig: ClientConfig): MutableConfig['plugins'] => {
  /**
   * Plugins for configuration normalization.
   */
  const plugins: MutableConfig['plugins'] = (userConfig.plugins ?? []).map(
    (plugin) => {
      if (typeof plugin === 'string') {
        return {
          name: plugin,
        }
      }
      return plugin
    },
  )
  return plugins
}

/**
 * Normalize generated schema exports without changing the selected validator representation.
 * @param userConfig - Programmatic overrides and callbacks merged with executable c12 discovery.
 * @returns Export-enabled JSON schema options merged with the user's boolean or object setting.
 */
const getSchemas = (userConfig: ClientConfig): MutableConfig['schemas'] => {
  let schemas: MutableConfig['schemas'] = {
    export: true,
    type: 'json',
  }
  if (typeof userConfig.schemas === 'boolean') {
    schemas.export = userConfig.schemas
  } else {
    schemas = {
      ...schemas,
      ...userConfig.schemas,
    }
  }
  return schemas
}

/**
 * Normalize service inclusion, names and response behavior with legacy defaults.
 * @param userConfig - Programmatic overrides and callbacks merged with executable c12 discovery.
 * @returns Service settings with function emission, body responses, operation IDs and `{{name}}Service` naming as defaults.
 */
const getServices = (userConfig: ClientConfig): MutableConfig['services'] => {
  let services: MutableConfig['services'] = {
    asClass: false,
    export: true,
    name: '{{name}}Service',
    operationId: true,
    response: 'body',
  }
  if (typeof userConfig.services === 'boolean') {
    services.export = userConfig.services
  } else if (typeof userConfig.services === 'string') {
    services.include = userConfig.services
  } else {
    services = {
      ...services,
      ...userConfig.services,
    }
  }
  return services
}

/**
 * Normalize model inclusion, naming, enum and date behavior with legacy defaults.
 * @param userConfig - Programmatic overrides and callbacks merged with executable c12 discovery.
 * @returns Export-enabled model settings with preserved names, tree grouping and disabled enum/date transformation by default.
 */
const getTypes = (userConfig: ClientConfig): MutableConfig['types'] => {
  let types: MutableConfig['types'] = {
    dates: false,
    enums: false,
    export: true,
    name: 'preserve',
    tree: true,
  }
  if (typeof userConfig.types === 'boolean') {
    types.export = userConfig.types
  } else if (typeof userConfig.types === 'string') {
    types.include = userConfig.types
  } else {
    types = {
      ...types,
      ...userConfig.types,
    }
  }
  return types
}

/**
 * Run fresh c12 discovery, apply legacy shallow precedence and freeze each normalized client configuration.
 * @param userConfig - Programmatic overrides and callbacks merged with executable c12 discovery.
 * @param loadFromFile - Whether c12 may discover and execute configuration modules; canonical workflows disable it.
 * @returns Ordered immutable client configurations; missing required options or c12 loading reject with a configuration failure.
 */
const resolveConfigs = async (
  userConfig: UserConfig,
  loadFromFile = true,
): Promise<Config[]> => {
  let configurationFile: string | undefined = undefined
  if (userConfig.configFile) {
    const parts = userConfig.configFile.split('.')
    configurationFile = parts.slice(0, parts.length - 1).join('.')
  }

  const configFromFile = loadFromFile
    ? (
        await (
          await importConfigLoader()
        ).loadConfig<UserConfig>({
          ...(configurationFile ? { configFile: configurationFile } : {}),
          jitiOptions: {
            esmResolve: true,
          },
          name: 'openapi-ts',
        })
      ).config
    : undefined

  const userConfigs: ClientConfig[] = Array.isArray(userConfig)
    ? userConfig
    : Array.isArray(configFromFile)
      ? configFromFile.map((config) => ({
          ...config,
          ...userConfig,
        }))
      : [{ ...(configFromFile ?? {}), ...userConfig }]

  return userConfigs.map((userConfig) => {
    const {
      base,
      configFile = '',
      debug = false,
      dryRun = false,
      exportCore = true,
      grouping,
      input,
      name,
      request,
      useOptions = true,
    } = userConfig

    const output = getOutput(userConfig)
    const packageMetadata = getPackageMetadata(userConfig)

    if (!input) {
      throw new ConfigError({
        cause: 'missing-input',
        message:
          '🚫 input not provided - provide path to OpenAPI specification',
        reason: 'config-validation-failed',
        stage: 'configuration',
      })
    }

    if (!output.path) {
      throw new ConfigError({
        cause: 'missing-output',
        message:
          '🚫 output not provided - provide path where we should generate your client',
        reason: 'config-validation-failed',
        stage: 'configuration',
      })
    }

    const client = getClient(userConfig)
    const generationOptions = getGenerationOptions(userConfig)
    const plugins = getPlugins(userConfig)
    const schemas = getSchemas(userConfig)
    const services = getServices(userConfig)
    const types = getTypes(userConfig)

    output.path = path.resolve(process.cwd(), output.path)

    return freezeConfig({
      base,
      client,
      configFile,
      debug,
      dryRun,
      exportCore: isStandaloneClient(client) ? false : exportCore,
      generationOptions,
      // Left out when unset, so a frozen config of the default mode is unchanged.
      ...(grouping === undefined ? {} : { grouping }),
      input,
      name,
      output,
      outputLanguage: generationOptions.outputLanguage.value,
      includeTests: generationOptions.includeTests.value,
      package: packageMetadata,
      plugins,
      request,
      schemas,
      services,
      types,
      useOptions,
    })
  })
}

/** c12 discovery and legacy normalization, acquired once per invocation Layer.
 * @see [Typechecked composition and test-Layer examples](../../sdk-generator/examples/composition.ts)
 */
export class ConfigurationService extends Context.Service<
  ConfigurationService,
  ConfigurationServiceShape
>()('@specemit/ConfigurationService') {
  /**
   * Construct the fresh configuration-loading capability without reading files.
   */
  static readonly make = Effect.sync(() =>
    ConfigurationService.of({
      /**
       * Discover executable configuration and apply the existing client normalization rules.
       * @param userConfig - Programmatic overrides and callbacks merged with executable c12 discovery.
       * @param loadFromFile - Whether c12 may discover and execute configuration modules; canonical workflows disable it.
       * @returns Lazy ordered immutable configurations, or ConfigError for discovery and validation failures.
       * @remarks Loading stays fresh on every call. Programmatic overrides retain shallow precedence and callback identity. c12 exports may execute asynchronous user code without cooperative cancellation.
       */
      resolve: Effect.fn('configuration.resolve')(
        (userConfig: UserConfig, loadFromFile = true) =>
          Effect.tryPromise({
            /**
             * Run the boundary operation so the owning Effect can translate its exception or rejection.
             * @returns The computed result under the existing configuration normalization contract.
             */
            try: () => resolveConfigs(userConfig, loadFromFile),
            /**
             * Translate the external failure into the owning domain’s typed error while retaining its cause.
             * @param cause - Original failure value retained for typed recovery and diagnostics.
             * @returns The `ConfigError` result.
             */
            catch: (cause) =>
              hasGeneratorErrorTag(cause, 'ConfigError')
                ? cause
                : new ConfigError({
                    cause,
                    message: toGeneratorErrorMessage(cause),
                    reason: 'config-load-failed',
                    stage: 'configuration',
                  }),
          }),
        (program) => observeOperation('configuration.resolve', program),
      ),
    }),
  )

  /**
   * Provide the live domain contract; compose this Layer once per owning invocation.
   */
  static readonly layer = Layer.effect(this, this.make)
}

/**
 * Lazily resolve configuration using the provided c12 service.
 * @param userConfig - Programmatic overrides and callbacks merged with executable c12 discovery.
 * @param loadFromFile - Whether c12 may discover and execute configuration modules; canonical workflows disable it.
 * @returns Lazy ordered immutable configurations, or ConfigError; requires ConfigurationService.
 * @remarks This adapter delegates instrumentation to the service and leaves runtime ownership to its caller.
 * @see [Typechecked composition and test-Layer examples](../../sdk-generator/examples/composition.ts)
 */
export const initConfigsEffect = Effect.fn('configuration.init')(
  (userConfig: UserConfig, loadFromFile = true) =>
    Effect.gen(function* () {
      const service = yield* ConfigurationService
      return yield* service.resolve(userConfig, loadFromFile)
    }),
)

/**
 * Resolve configuration at the Promise compatibility boundary.
 * @param userConfig - Programmatic overrides and callbacks merged with executable c12 discovery.
 * @param loadFromFile - Whether c12 may discover and execute configuration modules; canonical workflows disable it.
 * @returns Ordered immutable configurations after the invocation Layer closes; rejects with ConfigError on invalid configuration.
 */
export const initConfigs = (
  userConfig: UserConfig,
  loadFromFile = true,
): Promise<Config[]> =>
  Effect.runPromise(
    initConfigsEffect(userConfig, loadFromFile).pipe(
      Effect.provide(ConfigurationService.layer),
    ),
  )

/**
 * Preserve the user configuration and its executable callbacks.
 * @param config - A client configuration or ordered array, including executable callbacks.
 * @returns The exact supplied object or array without copying or normalization.
 */
export const defineConfig = (config: UserConfig): UserConfig => config
