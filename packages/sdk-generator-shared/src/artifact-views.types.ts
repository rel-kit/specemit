/**
 * Row shapes for the generated-output views shared by the hosted viewer
 * (`apps/docs`) and the CLI preview: one MCP tool, one Postman request, and the
 * commands that connect an MCP client to a generated server.
 */
import type { JsonObject } from './generator/artifact-workflows/types'

/** One MCP tool as the views list it. */
export type McpToolView = {
  /** MCP tool annotations (`readOnlyHint`, `destructiveHint`, …), booleans only. */
  readonly annotations: Record<string, boolean>
  /** Tool description. */
  readonly description: string
  /** JSON Schema of the tool's input. */
  readonly inputSchema: JsonObject
  /** HTTP method of the operation the tool calls. */
  readonly method: string
  /** Tool name. */
  readonly name: string
  /** JSON Schema of the tool's output. */
  readonly outputSchema: JsonObject
  /** Path of the operation the tool calls. */
  readonly path: string
}

/** The tools of a runtime definition and its shared JSON Schema components. */
export type McpToolsView = {
  /** Shared schema components referenced by the tool schemas. */
  readonly components: JsonObject
  /** Tools in definition order. */
  readonly tools: McpToolView[]
}

/** One request of a Postman collection, flattened out of its folders. */
export type PostmanRequestView = {
  /** Folder names joined with ` / `; empty at the collection root. */
  readonly folder: string
  /** Dot-separated item indexes, stable for one collection. */
  readonly identity: string
  /** HTTP method. */
  readonly method: string
  /** Request name, or the method when unnamed. */
  readonly name: string
  /** Request URL as written, or rebuilt from its parts. */
  readonly url: string
  /** The raw request object. */
  readonly request: JsonObject
  /** Saved example responses. */
  readonly responses: ReadonlyArray<JsonObject[string]>
}

/** MCP transports a generated server can be built for. */
export type McpTransportName = 'stdio' | 'streamable-http' | 'both'

/** How to build, start and inspect a generated MCP server. */
export type McpClientInstructions = {
  /** Commands that install and build the project. */
  readonly buildCommand: string
  /** Command that opens the MCP Inspector against the server. */
  readonly inspectorCommand: string
  /** Command that starts the HTTP server; none for stdio only. */
  readonly startCommand: string | undefined
  /** Health URL of the HTTP server; none for stdio only. */
  readonly healthUrl: string | undefined
  /** How the Inspector reaches the server. */
  readonly connection: string
}
