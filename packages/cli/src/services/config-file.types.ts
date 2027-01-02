/**
 * Types for the configuration file: the user-facing `SpecemitConfig` accepted
 * by `defineConfig`, the decoded form commands read, and the `ConfigFile`
 * service contract. All are derived from `config.schemas.ts`.
 */
import type * as Effect from 'effect/Effect'
import type * as Option from 'effect/Option'
import type { ConfigInvalid, OutputWriteFailed } from '../errors'
import type {
  OpenApiFormat,
  SpecemitConfigSchema,
  TargetName,
} from './config.schemas'

/** The object a `specemit.config.ts` file exports through `defineConfig`. */
export type SpecemitConfig = typeof SpecemitConfigSchema.Encoded

/** A target name: `sdk`, `docs`, `scalar`, `postman`, `mcp` or `openapi`. */
export type TargetNameValue = typeof TargetName.Type

/** A `convert` format: `json`, `yaml` or `both`. */
export type OpenApiFormatValue = typeof OpenApiFormat.Type

/** A configuration file after loading and validation. */
export type LoadedConfig = {
  /** Path of the file that was loaded, relative to the working directory; none when no file exists. */
  readonly path: Option.Option<string>
  /** Validated contents; empty when no file exists. */
  readonly config: typeof SpecemitConfigSchema.Type
}

/** How `ConfigFile.load` treats an explicit path. */
export type LoadConfigOptions = {
  /** Treat a missing `--config` file as no configuration (used by `init`, which creates it). */
  readonly allowMissing: boolean
}

/** How `ConfigFile.write` lays out the file. */
export type WriteConfigOptions = {
  /** Use the Prettier configuration that applies to the file; when it cannot be loaded, the file is written as without it. */
  readonly likeRepository: boolean
  /** Replace the file in one step, so a failed write keeps the old one. The monorepo setup needs this; other writes go to the file directly, which respects its permissions. */
  readonly inOneStep: boolean
}

/** Reads and writes the configuration file. */
export type ConfigFileShape = {
  /**
   * Load `--config <path>` or discover `specemit.config.{ts,mts,js,mjs,json}` in the working directory.
   * @param explicitPath - The `--config` value, if passed; a missing explicit file is an error unless allowed.
   * @param options - Load options; defaults to `{ allowMissing: false }`.
   */
  readonly load: (
    explicitPath: Option.Option<string>,
    options?: LoadConfigOptions,
  ) => Effect.Effect<LoadedConfig, ConfigInvalid>
  /**
   * Write a configuration file.
   * @param path - Destination, relative to the working directory.
   * @param config - Answers to save; never contains header values.
   * @param options - Layout of the file; defaults to `{ likeRepository: false }`.
   */
  readonly write: (
    path: string,
    config: SpecemitConfig,
    options?: WriteConfigOptions,
  ) => Effect.Effect<void, OutputWriteFailed>
}
