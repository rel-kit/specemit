/**
 * The `specemit` package entry for configuration files. `defineConfig` gives
 * `specemit.config.ts` type checking and editor completion; the CLI validates
 * the same shape at run time with `SpecemitConfigSchema`, so a value that
 * type-checks here is accepted by `specemit` and an unknown key is rejected
 * with exit code 2.
 *
 * @packageDocumentation
 */
import type { SpecemitConfig } from './services/config-file.types'
export type {
  OpenApiFormatValue as OpenApiFormat,
  SpecemitConfig,
  TargetNameValue as TargetName,
} from './services/config-file.types'

/**
 * Declare a Specemit configuration with type checking.
 * @param config - Input, output folder, targets and per-target options; header values do not belong here.
 * @returns The same object, unchanged.
 * @example
 * ```ts
 * export default defineConfig({ input: './openapi.yaml', out: './generated', targets: ['sdk', 'docs'] })
 * ```
 */
export const defineConfig = (config: SpecemitConfig): SpecemitConfig => config
