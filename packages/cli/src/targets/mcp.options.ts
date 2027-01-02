/**
 * Maps the CLI's MCP option names (`mcp.schemas.ts`) to the generator's,
 * including `--allow-large` as `acknowledgeLargeSelection`. Pure.
 */
import type { McpOptions } from '@specemit/sdk-generator-shared/generator/artifact-workflows/contracts'
import type { McpTargetOptions } from './mcp.target.types'

/**
 * Add a key only when its list is not empty, so unselected filters stay unset.
 * @param key - Generator option name.
 * @param values - CLI list.
 * @returns A one-key object or an empty one.
 */
const listed = (key: string, values: ReadonlyArray<string>) =>
  values.length > 0 ? { [key]: [...values] } : {}

/**
 * Map CLI option names to the generator's.
 * @param options - Effective MCP options.
 * @param dockerfile - Whether to add the Dockerfile.
 * @param name - Project name from `projectName`.
 * @returns The generator's MCP options.
 */
export const toGeneratorOptions = (
  options: McpTargetOptions,
  dockerfile: boolean,
  name: string,
): McpOptions => ({
  transport: options.transport,
  name,
  ...listed('tags', options.tags),
  ...listed('excludeTags', options.excludeTags),
  ...listed('operationIds', options.operations),
  ...listed('excludeOperationIds', options.excludeOperations),
  ...listed('methods', options.methods),
  includeDeprecated: options.includeDeprecated,
  readOnly: options.readOnly,
  acknowledgeLargeSelection: options.allowLarge,
  // Only set when on, so the generator's recorded options stay as they were.
  ...(options.strict ? { strict: true } : {}),
  ...(options.groupBy === 'tag' ? { grouping: options.groupBy } : {}),
  includeDockerfile: dockerfile,
  ...(options.baseUrl === undefined ? {} : { baseUrl: options.baseUrl }),
  ...(options.package === undefined ? {} : { package: options.package }),
})
