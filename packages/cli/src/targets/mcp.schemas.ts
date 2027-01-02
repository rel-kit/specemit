/**
 * Option schema of the `mcp` target and `mcp serve` in the CLI's vocabulary:
 * the `mcp` block of the configuration file and the options recorded in the
 * manifest. Operation selection (`tags`, `operations`, `methods`, their
 * exclusions, `readOnly`, `includeDeprecated`) is shared by the generated
 * project and the served tools; `mcp.target.ts` maps these names to the MCP
 * generator's.
 */
import * as Schema from 'effect/Schema'

/** Transport the generated project starts with. */
export const McpTransport = Schema.Literals([
  'stdio',
  'streamable-http',
  'both',
])

/** HTTP methods operations can be selected by. */
export const McpMethod = Schema.Literals([
  'GET',
  'POST',
  'PUT',
  'PATCH',
  'DELETE',
  'HEAD',
  'OPTIONS',
  'TRACE',
])

/** The `mcp` block of the configuration file; every key is optional. */
export const McpOptionsBlock = Schema.Struct({
  /** MCP package folder; only with `layout: "monorepo"`, where `mcp` needs it. */
  out: Schema.optionalKey(Schema.String),
  /** Name in the MCP package's `package.json`; only with `layout: "monorepo"`, where `mcp` needs it. */
  packageName: Schema.optionalKey(Schema.String),
  /** Transport; defaults to `stdio`. */
  transport: Schema.optionalKey(McpTransport),
  /** Project and server name, lower-case with hyphens; defaults to the API title as a slug followed by `-mcp`. */
  name: Schema.optionalKey(Schema.String),
  /** Only operations with one of these tags. */
  tags: Schema.optionalKey(Schema.Array(Schema.String)),
  /** Never operations with one of these tags. */
  excludeTags: Schema.optionalKey(Schema.Array(Schema.String)),
  /** Only these operation ids. */
  operations: Schema.optionalKey(Schema.Array(Schema.String)),
  /** Never these operation ids. */
  excludeOperations: Schema.optionalKey(Schema.Array(Schema.String)),
  /** Only operations using these HTTP methods. */
  methods: Schema.optionalKey(Schema.Array(McpMethod)),
  /** Only read operations (GET, HEAD, OPTIONS); defaults to `false`. */
  readOnly: Schema.optionalKey(Schema.Boolean),
  /** Include deprecated operations; defaults to `false`. */
  includeDeprecated: Schema.optionalKey(Schema.Boolean),
  /** Base URL of the API the tools call; defaults to the specification's server. */
  baseUrl: Schema.optionalKey(Schema.String),
  /** Add a Dockerfile to the generated project; defaults to `false`. */
  dockerfile: Schema.optionalKey(Schema.Boolean),
  /** Accept a selection of more than 100 tools, up to the fixed limit of 500; defaults to `false`. */
  allowLarge: Schema.optionalKey(Schema.Boolean),
  /** Fail when an operation cannot become a tool instead of skipping it; defaults to `false`. */
  strict: Schema.optionalKey(Schema.Boolean),
})
