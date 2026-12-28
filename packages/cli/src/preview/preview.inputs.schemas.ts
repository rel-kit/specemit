/**
 * Executable schemas for what the generated-target views read back from the
 * output folder: the MCP options recorded in the manifest and the Postman
 * collection's JSON text. `preview.inputs.ts` decodes with them.
 */
import * as Schema from 'effect/Schema'
import { McpOptionsBlock } from '../targets/mcp.schemas'

/** The `mcp` manifest options: the config block plus `baseUrl`, which the manifest stores as `null` when unset. */
export const McpManifestOptions = Schema.Struct({
  ...McpOptionsBlock.fields,
  baseUrl: Schema.optionalKey(Schema.NullOr(Schema.String)),
})

/** Text of a file that holds one JSON object, such as a Postman collection. */
export const JsonObjectText = Schema.fromJsonString(
  Schema.Record(Schema.String, Schema.Json),
)
