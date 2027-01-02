/**
 * The shape of `preview-data.json`, which `specemit preview` composes from an
 * output folder and the viewer renders. Every path in it is relative to the
 * site or to the user's project; no absolute path of the machine appears.
 */

/** A JSON value from a generated file. */
export type JsonValue =
  | string
  | number
  | boolean
  | null
  | ReadonlyArray<JsonValue>
  | { readonly [key: string]: JsonValue }

/** One entry of the Docs sidebar: a page, or a group of pages. */
export type DocsNavItem = {
  /** Page id, or a group id when the entry has children. */
  readonly id: string
  readonly title: string
  readonly children?: ReadonlyArray<DocsNavItem>
}

/** The API operation a page documents. */
export type DocsOperation = {
  readonly operationId: string
  /** Upper-case HTTP method. */
  readonly method: string
  readonly path: string
  /** Resource group. */
  readonly tag: string
  /** Documented response statuses. */
  readonly statuses: ReadonlyArray<string>
}

/** One documentation page, read from disk. */
export type DocsPage = {
  /** Path below `docs/reference/` without groups or extension, such as `pet/add-pet`. */
  readonly id: string
  readonly kind: 'overview' | 'page' | 'operation'
  readonly title: string
  /** Path relative to the output folder, such as `docs/reference/index.mdx`. */
  readonly file: string
  /** The file as written, frontmatter included. */
  readonly markdown: string
  /** ISO date of the last change when the file differs from what Specemit generated. */
  readonly editedAt?: string
  readonly operation?: DocsOperation
}

/** The Docs and API Reference views. */
export type DocsData = {
  readonly navigation: ReadonlyArray<DocsNavItem>
  readonly pages: ReadonlyArray<DocsPage>
}

/** One tool of the generated MCP server. */
export type McpTool = {
  readonly name: string
  readonly description: string
  readonly method: string
  readonly path: string
  /** JSON Schema of the tool's input. */
  readonly inputSchema: { readonly [key: string]: JsonValue }
}

/** A generated file offered for download. */
export type DownloadFile = {
  readonly name: string
  /** URL relative to the site root. */
  readonly href: string
}

/** The MCP view. */
export type McpData = {
  /** Server name. */
  readonly name: string
  readonly transport: 'stdio' | 'streamable-http' | 'both'
  /** Server folder relative to the user's project, such as `./specemit/mcp`. */
  readonly projectPath: string
  /** Tools, or `null` when the output has no specification to read them from. */
  readonly tools: ReadonlyArray<McpTool> | null
  /** Schemas the tool inputs refer to. */
  readonly components: { readonly [key: string]: JsonValue }
  /** Environment variable names the server reads. */
  readonly environment: ReadonlyArray<string>
  readonly commands: {
    /** Installs the workspace from the repository's root; only for a package of a monorepo. */
    readonly install?: string
    /** Installs and builds the server in its folder; `null` for a package of a monorepo, which has no build. */
    readonly build: string | null
    /** Starts the HTTP server; `null` for stdio only. */
    readonly start: string | null
    readonly health: string | null
    readonly inspect: string
    readonly connection: string
  }
  /** `mcpServers` settings for an MCP client, as JSON text. */
  readonly clientConfig: string
  readonly files: ReadonlyArray<DownloadFile>
}

/** One request of the Postman collection. */
export type PostmanRequest = {
  readonly id: string
  readonly name: string
  readonly method: string
  readonly url: string
  /** Folder path; empty at the collection root. */
  readonly folder: string
  /** The request and its saved responses, as in the collection. */
  readonly detail: JsonValue
}

/** The Postman view. */
export type PostmanData = {
  readonly name: string
  readonly file: DownloadFile
  readonly requests: ReadonlyArray<PostmanRequest>
}

/** Everything the viewer shows. A view is present only when its target was generated. */
export type PreviewData = {
  /** API title. */
  readonly title: string
  /** Operations of the API, when a generated target lists them. */
  readonly operationCount?: number
  readonly docs?: DocsData
  /** URL of the Scalar page, relative to the site root. */
  readonly scalar?: string
  readonly mcp?: McpData
  readonly postman?: PostmanData
  /** Normalized OpenAPI files. */
  readonly openapi?: ReadonlyArray<DownloadFile>
}
