/**
 * Option resolution for every target in the order flag → configuration file →
 * default, as plain functions over the already-parsed values. Each command
 * passes the overrides its flags supplied; `generate` passes none. Defaults
 * live here and only here, so `--help` text, the manifest and `generate` agree.
 * Array options treat an empty list as "not supplied".
 */
import type { SpecemitConfig } from '../services/config-file.types'
import type {
  DocsTargetOptions,
  McpTargetOptions,
  PostmanSyncOptions,
  PostmanTargetOptions,
  ScalarTargetOptions,
  SdkTargetOptions,
} from '../targets'
import type {
  DocsOverrides,
  McpOverrides,
  PostmanOverrides,
  ScalarOverrides,
  SdkOverrides,
} from './target-options.types'

/** The configuration file as the commands read it. */
type Config = SpecemitConfig

/**
 * First list that has entries.
 * @typeParam A - Element type.
 * @param lists - Candidates in priority order.
 * @returns The first non-empty list, or an empty one.
 */
const firstList = <A>(
  ...lists: ReadonlyArray<ReadonlyArray<A> | undefined>
): ReadonlyArray<A> => lists.find((list) => list && list.length > 0) ?? []

/**
 * Resolve how SDK methods are grouped, for every target that shows them.
 * @param flag - Value of `--group-by`, if passed.
 * @param config - The loaded configuration.
 * @returns The flag, else `sdk.groupBy` in the config, else `path`. The `docs` and `mcp` targets read the `sdk` block too, so one setting keeps their call paths and files in step with the SDK.
 */
const resolveGroupBy = (
  flag: SdkTargetOptions['groupBy'] | undefined,
  config: Config,
): SdkTargetOptions['groupBy'] => flag ?? config.sdk?.groupBy ?? 'path'

/**
 * Decide which formatter runs over the SDK files.
 * @param flag - Value of `--format`, if passed.
 * @param config - The loaded configuration.
 * @param noFormat - Whether `--no-format` was passed.
 * @returns `none` with `--no-format`, whatever else is set; else the `--format` flag; else `none` when the top-level `format` is `false`; else `sdk.format`; else `prettier`. The manifest records this value, so it always names what ran.
 */
export const resolveSdkFormat = (
  flag: SdkTargetOptions['format'] | undefined,
  config: Config,
  noFormat: boolean,
): SdkTargetOptions['format'] => {
  if (noFormat) return 'none'
  if (flag !== undefined) return flag
  if (config.format === false) return 'none'
  return config.sdk?.format ?? 'prettier'
}

/**
 * Resolve the `sdk` options.
 * @param flags - Values from flags.
 * @param config - The loaded configuration.
 * @param noFormat - Whether `--no-format` was passed.
 * @returns Effective options; `packageName` stays unset when neither flag nor config gives one (the target derives it). `format` follows `resolveSdkFormat`.
 */
export const resolveSdkOptions = (
  flags: SdkOverrides,
  config: Config,
  noFormat: boolean,
): SdkTargetOptions => ({
  client: flags.client ?? config.sdk?.client ?? 'fetch',
  language: flags.language ?? config.sdk?.language ?? 'typescript',
  packageName: flags.packageName ?? config.sdk?.packageName,
  tests: flags.tests ?? config.sdk?.tests ?? false,
  format: resolveSdkFormat(flags.format, config, noFormat),
  groupBy: resolveGroupBy(flags.groupBy, config),
})

/**
 * Resolve the `scalar` options.
 * @param flags - Values from flags.
 * @param config - The loaded configuration.
 * @returns Effective options.
 */
export const resolveScalarOptions = (
  flags: ScalarOverrides,
  config: Config,
): ScalarTargetOptions => ({
  server: flags.server ?? config.scalar?.server ?? true,
})

/**
 * Resolve the `postman` conversion options.
 * @param flags - Values from flags.
 * @param config - The loaded configuration.
 * @returns Effective options.
 */
export const resolvePostmanOptions = (
  flags: PostmanOverrides,
  config: Config,
): PostmanTargetOptions => ({
  folders: flags.folders ?? config.postman?.folders ?? 'tags',
  requestNames:
    flags.requestNames ?? config.postman?.requestNames ?? 'fallback',
  examples: flags.examples ?? config.postman?.examples ?? 'example',
  includeAuth: flags.includeAuth ?? config.postman?.includeAuth ?? false,
})

/**
 * Resolve the `postman sync` options.
 * @param flags - Values from flags.
 * @param config - The loaded configuration.
 * @returns Effective options.
 */
export const resolvePostmanSyncOptions = (
  flags: PostmanOverrides,
  config: Config,
): PostmanSyncOptions => ({
  ...resolvePostmanOptions(flags, config),
  syncExamples: flags.syncExamples ?? config.postman?.syncExamples ?? false,
  deleteOrphans: flags.deleteOrphans ?? config.postman?.deleteOrphans ?? false,
})

/**
 * Resolve the `mcp` options.
 * @param flags - Values from flags.
 * @param config - The loaded configuration.
 * @returns Effective options.
 */
export const resolveMcpOptions = (
  flags: McpOverrides,
  config: Config,
): McpTargetOptions => ({
  transport: flags.transport ?? config.mcp?.transport ?? 'stdio',
  name: flags.name ?? config.mcp?.name,
  tags: firstList(flags.tags, config.mcp?.tags),
  excludeTags: firstList(flags.excludeTags, config.mcp?.excludeTags),
  operations: firstList(flags.operations, config.mcp?.operations),
  excludeOperations: firstList(
    flags.excludeOperations,
    config.mcp?.excludeOperations,
  ),
  methods: firstList(flags.methods, config.mcp?.methods),
  readOnly: flags.readOnly ?? config.mcp?.readOnly ?? false,
  includeDeprecated:
    flags.includeDeprecated ?? config.mcp?.includeDeprecated ?? false,
  baseUrl: flags.baseUrl ?? config.mcp?.baseUrl,
  dockerfile: flags.dockerfile ?? config.mcp?.dockerfile ?? false,
  allowLarge: flags.allowLarge ?? config.mcp?.allowLarge ?? false,
  strict: flags.strict ?? config.mcp?.strict ?? false,
  groupBy: resolveGroupBy(flags.groupBy, config),
})

/**
 * Resolve the `docs` options.
 * @param flags - Values from `--title` and `--group-by`.
 * @param config - The loaded configuration.
 * @returns Effective options; `title` stays unset when neither flag nor config gives one (the target uses the API title).
 */
export const resolveDocsOptions = (
  flags: DocsOverrides,
  config: Config,
): DocsTargetOptions => ({
  title: flags.title ?? config.docs?.title,
  groupBy: resolveGroupBy(flags.groupBy, config),
})
