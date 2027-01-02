import type { Operation } from '../openapi/common/interfaces/client'
import type { SdkGrouping } from '../generator/generate/sdkGrouping.types'
import type { GenerationIssue } from './issues'
import type { SdkPackageStructure } from './packageStructure'
import type { Plugins } from './plugins'
import type { ExtractArrayOfObjects } from './utils'

/**
 * Immutable contract used by configuration normalization.
 * @typeParam T - Value or model type carried through the input and result.
 */
type Immutable<T> = T extends (...args: never[]) => unknown
  ? T
  : T extends readonly (infer Item)[]
    ? readonly Immutable<Item>[]
    : T extends object
      ? { readonly [Key in keyof T]: Immutable<T[Key]> }
      : T

/**
 * Client contract used by configuration normalization.
 */
type Client = 'angular' | 'axios' | 'fetch' | 'node' | 'xhr'

/**
 * Output language contract used by configuration normalization.
 */
export type OutputLanguage = 'javascript' | 'typescript'

/**
 * Package publish config contract used by configuration normalization.
 */
export interface PackagePublishConfig {
  /**
   * Access retained by the configuration normalization contract.
   */
  access?: 'public' | 'restricted'

  /**
   * Registry retained by the configuration normalization contract.
   */
  registry?: string

  /**
   * Tag retained by the configuration normalization contract.
   */
  tag?: string
  [key: string]: unknown
}

/**
 * Package metadata config contract used by configuration normalization.
 */
export interface PackageMetadataConfig {
  /** Framework peer ranges overriding the fixture-verified Angular/RxJS defaults. */
  peerDependencies?: Record<string, string> | undefined

  /**
   * Package description written to generated package metadata.
   */
  description?: string | undefined

  /**
   * Public entrypoint file for generated package consumers.
   * @default './index.ts'
   */
  entrypoint?: string | undefined

  /**
   * Publishable files declared in generated package metadata.
   */
  files?: string[] | undefined

  /**
   * Package license written to generated package metadata.
   */
  license?: string | undefined

  /**
   * Package name written to generated package metadata.
   */
  name?: string | undefined

  /**
   * Mark generated package metadata as private.
   * @default true
   */
  private?: boolean | undefined

  /**
   * Publish configuration written to generated package metadata.
   */
  publishConfig?: PackagePublishConfig | undefined

  /**
   * Arrange the SDK as a workspace package instead of in the flat layout.
   * `entrypoint`, `types`, `files` and `private` then follow the structure.
   */
  structure?: SdkPackageStructure | undefined

  /**
   * JavaScript module type for the generated package.
   * @default 'module'
   */
  type?: 'commonjs' | 'module'

  /**
   * Type declaration entrypoint for generated package consumers.
   * @default './index.ts'
   */
  types?: string | undefined

  /**
   * Package version written to generated package metadata.
   * @default '0.0.0'
   */
  version?: string | undefined
}

/**
 * Client config contract used by configuration normalization.
 */
export interface ClientConfig {
  /**
   * Manually set base in OpenAPI config instead of inferring from server value
   * @deprecated
   */
  base?: string | undefined

  /**
   * HTTP client to generate
   * @default 'fetch'
   */
  client?:
    | Client
    | {
        /**
         * @deprecated Local SDK clients are generated from bundled templates.
         * This option is retained for config compatibility and has no effect.
         * @default false
         */
        inline?: boolean

        /**
         * HTTP client to generate
         * @default 'fetch'
         */
        name: Client
      }

  /**
   * Path to the config file. Set this value if you don't use the default
   * config file name, or it's not located in the project root.
   */
  configFile?: string | undefined

  /**
   * Run in debug mode?
   * @default false
   */
  debug?: boolean | undefined

  /**
   * Skip writing files to disk?
   * @default false
   */
  dryRun?: boolean

  /**
   * Generate core client classes?
   * @default true
   */
  exportCore?: boolean

  /**
   * Include generated SDK test artifacts in output?
   * @default false
   */
  includeTests?: boolean | undefined

  /**
   * How operations are arranged on the SDK entry object. `path` uses the
   * first static path segment and the tag; `tag` puts an operation under its
   * first tag alone (`sdk.chat.chatPostMessage`) and keeps the path-based
   * place for an untagged operation.
   * @default 'path'
   */
  grouping?: SdkGrouping | undefined

  /**
   * The relative location of the OpenAPI spec
   */
  input: string | Record<string, unknown>

  /**
   * Custom client class name
   * @deprecated
   */
  name?: string | undefined

  /**
   * Metadata for package-ready SDK output.
   */
  package?: boolean | PackageMetadataConfig

  /**
   * The relative location of the output directory
   */
  output:
    | string
    | {
        /**
         * Process output folder with formatter?
         * @default false
         */
        format?: 'biome' | 'prettier' | false

        /**
         * Process output folder with linter?
         * @default false
         */
        lint?: 'biome' | 'eslint' | false

        /**
         * The relative location of the output directory
         */
        path: string
      }

  /**
   * Plugins are used to generate additional output files from provided input.
   */
  plugins?: ReadonlyArray<Plugins['name'] | Plugins>

  /**
   * Source language emitted for generated SDK files.
   * @default 'typescript'
   */
  outputLanguage?: OutputLanguage | undefined

  /**
   * Path to custom request file
   * @deprecated
   */
  request?: string | undefined

  /**
   * Generate JSON schemas?
   * @default true
   */
  schemas?:
    | boolean
    | {
        /**
         * Generate JSON schemas?
         * @default true
         */
        export?: boolean

        /**
         * Choose schema type to generate. Select 'form' if you don't want
         * descriptions to reduce bundle size and you plan to use schemas
         * for form validation
         * @default 'json'
         */
        type?: 'form' | 'json'
      }

  /**
   * Generate services?
   * @default true
   */
  services?:
    | boolean
    | string
    | {
        /**
         * Group operation methods into service classes? When enabled, you can
         * select which classes to export with `services.include` and/or
         * transform their names with `services.name`.
         *
         * Note that by enabling this option, your services will **NOT**
         * support {@link https://developer.mozilla.org/docs/Glossary/Tree_shaking tree-shaking}.
         * For this reason, it is disabled by default.
         * @default false
         */
        asClass?: boolean

        /**
         * Generate services?
         * @default true
         */
        export?: boolean

        /**
         * Filter endpoints to be included in the generated services.
         * The provided string should be a regular expression where matched
         * results will be included in the output. The input pattern this
         * string will be tested against is `{method} {path}`. For example,
         * you can match `POST /api/v1/foo` with `^POST /api/v1/foo$`.
         */
        filter?: string

        /**
         * Include only service classes with names matching regular expression
         *
         * This option has no effect if `services.asClass` is `false`.
         */
        include?: string

        /**
         * Customize the generated service class names. The name variable is
         * obtained from your OpenAPI specification tags.
         *
         * This option has no effect if `services.asClass` is `false`.
         * @default '{{name}}Service'
         */
        name?: string

        /**
         * Customise the method name of methods within the service. By default, {@link Operation.name} is used.
         * @param operation - Operation identity or model selected by the owning workflow.
         * @returns The computed result under the existing configuration normalization contract.
         */
        methodNameBuilder?: (operation: Operation) => string

        /**
         * Use operation ID to generate operation names?
         * @default true
         */
        operationId?: boolean

        /**
         * Define shape of returned value from service calls
         * @default 'body'
         * @deprecated
         */
        response?: 'body' | 'response'
      }

  /**
   * Generate types?
   * @default true
   */
  types?:
    | boolean
    | string
    | {
        /**
         * Output Date type and possibly runtime transform instead of string for format "date-time"
         * @default false
         */
        dates?: boolean | 'types+transform' | 'types'

        /**
         * Generate enum definitions?
         * @default false
         */
        enums?: 'javascript' | 'typescript' | false

        /**
         * Generate types?
         * @default true
         */
        export?: boolean

        /**
         * Include only types matching regular expression
         */
        include?: string

        /**
         * Use your preferred naming pattern
         * @default 'preserve'
         */
        name?: 'PascalCase' | 'preserve'

        /**
         * Generate a tree of types containing all operations? It will be named
         * $OpenApiTs and is generated by default.
         * @default true
         */
        tree?: boolean
      }

  /**
   * Use options or arguments functions
   * @deprecated
   * @default true
   */
  useOptions?: boolean | undefined
}

/**
 * Resolved generation options contract used by configuration normalization.
 */
export interface ResolvedGenerationOptions {
  /**
   * Whether generated validation tests are included in the artifact manifest.
   */
  includeTests: {
    /**
     * Requested retained by the configuration normalization contract.
     */
    requested?: boolean | undefined

    /**
     * Value retained by the configuration normalization contract.
     */
    value: boolean
  }

  /**
   * Emitted implementation language; JavaScript retains companion type declarations.
   */
  outputLanguage: {
    /**
     * Generation issues retained with their existing public diagnostic shape.
     */
    issues: readonly GenerationIssue[]

    /**
     * Requested retained by the configuration normalization contract.
     */
    requested?: unknown

    /**
     * Value retained by the configuration normalization contract.
     */
    value: OutputLanguage
  }
}

/**
 * User config contract used by configuration normalization.
 */
export type UserConfig = ClientConfig

/**
 * Mutable config contract used by configuration normalization.
 */
export type MutableConfig = Omit<
  Required<ClientConfig>,
  | 'base'
  | 'client'
  | 'grouping'
  | 'includeTests'
  | 'name'
  | 'output'
  | 'outputLanguage'
  | 'package'
  | 'plugins'
  | 'request'
  | 'schemas'
  | 'services'
  | 'types'
> &
  Pick<
    ClientConfig,
    'base' | 'grouping' | 'includeTests' | 'name' | 'outputLanguage' | 'request'
  > & {
    /**
     * Client retained by the configuration normalization contract.
     */
    client: Extract<Required<ClientConfig>['client'], object>

    /**
     * Generation options retained by the configuration normalization contract.
     */
    generationOptions: ResolvedGenerationOptions

    /**
     * Output destination and post-processing options resolved before rendering.
     */
    output: Extract<Required<ClientConfig>['output'], object>

    /**
     * Package retained by the configuration normalization contract.
     */
    package?:
      | Extract<Exclude<Required<ClientConfig>['package'], boolean>, object>
      | undefined

    /**
     * Ordered plugin configuration, retaining executable callbacks from trusted c12 input.
     */
    plugins: ExtractArrayOfObjects<
      Required<ClientConfig>['plugins'],
      {
        /**
         * Name retained by the configuration normalization contract.
         */
        name: string
      }
    >

    /**
     * Schemas retained by the configuration normalization contract.
     */
    schemas: Extract<Required<ClientConfig>['schemas'], object>

    /**
     * Services retained by the configuration normalization contract.
     */
    services: Extract<Required<ClientConfig>['services'], object>

    /**
     * Types retained by the configuration normalization contract.
     */
    types: Extract<Required<ClientConfig>['types'], object>
  }

/**
 * Config contract used by configuration normalization.
 */
export type Config = Immutable<MutableConfig>

/**
 * Parser options contract used by configuration normalization.
 */
export type ParserOptions = Pick<
  Config,
  'client' | 'debug' | 'services' | 'types'
>

/**
 * Naming options contract used by configuration normalization.
 */
export type NamingOptions = Pick<Config, 'client' | 'services' | 'types'>

/**
 * Compiler options contract used by configuration normalization.
 */
export type CompilerOptions = Pick<Config, 'debug'>

/**
 * Docs options contract used by configuration normalization.
 */
export type DocsOptions = Pick<Config, 'client'>

/**
 * Sdk render options contract used by configuration normalization.
 */
export type SdkRenderOptions = Pick<
  Config,
  | 'base'
  | 'client'
  | 'debug'
  | 'exportCore'
  | 'generationOptions'
  | 'includeTests'
  | 'name'
  | 'output'
  | 'outputLanguage'
  | 'package'
  | 'plugins'
  | 'request'
  | 'schemas'
  | 'services'
  | 'types'
  | 'useOptions'
>
