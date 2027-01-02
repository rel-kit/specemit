/**
 * Executable schema for `specemit.config.{ts,js,json}`. `ConfigFile` decodes
 * every loaded file with it, rejecting unknown keys, so a misspelt key or an
 * unknown target name fails with the offending path instead of being ignored.
 * Shared answers sit at the top level; each target owns an options block (`openapi`,
 * `sdk`, `scalar`, `postman` and `mcp`, each defined beside its target). Header values
 * have no key here, so they can never be saved to a configuration file.
 */
import * as Schema from 'effect/Schema'
import { DocsOptionsBlock } from '../targets/docs.schemas'
import { McpOptionsBlock } from '../targets/mcp.schemas'
import { PostmanOptionsBlock } from '../targets/postman.schemas'
import { ScalarOptionsBlock } from '../targets/scalar.schemas'
import { SdkOptionsBlock } from '../targets/sdk.schemas'

/** Every output target, each written to the subfolder of the same name. */
export const TargetName = Schema.Literals([
  'sdk',
  'docs',
  'scalar',
  'postman',
  'mcp',
  'openapi',
])

/** Which serializations `convert` writes. */
export const OpenApiFormat = Schema.Literals(['json', 'yaml', 'both'])

/** Options of the `openapi` target (`specemit convert`). */
const OpenApiOptions = Schema.Struct({
  /** Which files to write; defaults to `both`. */
  format: Schema.optionalKey(OpenApiFormat),
  /** Add the `x-specemit-provenance` block; defaults to `false`. */
  provenance: Schema.optionalKey(Schema.Boolean),
})

/** A whole number of seconds greater than zero. */
const Seconds = Schema.Int.check(Schema.isGreaterThan(0))

/** The configuration file contract accepted by `defineConfig`. */
export const SpecemitConfigSchema = Schema.Struct({
  /** Specification file path, `http(s)` URL, or `-` for stdin. */
  input: Schema.optionalKey(Schema.String),
  /** Output folder; defaults to `./specemit`. */
  out: Schema.optionalKey(Schema.String),
  /** `monorepo` makes `out` the SDK package and `mcp.out` the MCP package of a workspace; without it every target gets its own folder below `out`. */
  layout: Schema.optionalKey(Schema.Literal('monorepo')),
  /** Targets `specemit generate` writes. */
  targets: Schema.optionalKey(Schema.Array(TargetName)),
  /** Resolve external `$ref`s before validation; defaults to `true`. */
  bundle: Schema.optionalKey(Schema.Boolean),
  /** Seconds to wait for a specification URL; defaults to 30. */
  timeout: Schema.optionalKey(Seconds),
  /** Format generated files with Prettier and specemit's fixed options; defaults to `true`. */
  format: Schema.optionalKey(Schema.Boolean),
  /** Options for the `openapi` target. */
  openapi: Schema.optionalKey(OpenApiOptions),
  /** Options for the `sdk` target. */
  sdk: Schema.optionalKey(SdkOptionsBlock),
  /** Options for the `scalar` target. */
  scalar: Schema.optionalKey(ScalarOptionsBlock),
  /** Options for the `postman` target and `postman sync`. */
  postman: Schema.optionalKey(PostmanOptionsBlock),
  /** Options for the `mcp` target and `mcp serve`. */
  mcp: Schema.optionalKey(McpOptionsBlock),
  /** Options for the `docs` target. */
  docs: Schema.optionalKey(DocsOptionsBlock),
})
