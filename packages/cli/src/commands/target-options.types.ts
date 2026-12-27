/**
 * Types for target option resolution. An "override" holds only the values a
 * caller supplied (command-line flags); `generate` passes none, so its targets
 * resolve from the configuration file and defaults alone.
 */
import type {
  DocsTargetOptions,
  McpTargetOptions,
  PostmanSyncOptions,
  ScalarTargetOptions,
  SdkTargetOptions,
} from '../targets'

/** Each option of `T`, possibly unset (`undefined` means the flag was not passed). */
type Overrides<T> = { readonly [K in keyof T]?: T[K] | undefined }

/** Flag values that override the `sdk` block. */
export type SdkOverrides = Overrides<SdkTargetOptions>

/** Flag values that override the `scalar` block. */
export type ScalarOverrides = Overrides<ScalarTargetOptions>

/** Flag values that override the `postman` block. */
export type PostmanOverrides = Overrides<PostmanSyncOptions>

/** Flag values that override the `mcp` block. */
export type McpOverrides = Overrides<McpTargetOptions>

/** Flag values for `docs`; unset ones fall back to the config. */
export type DocsOverrides = Overrides<DocsTargetOptions>
