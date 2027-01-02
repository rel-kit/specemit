/**
 * README of an MCP server that is a workspace package: how to start it from
 * source, where its settings are and what each folder holds. The standalone
 * project's README is written in `mcp.ts`. Pure.
 */
import type { McpPackageOptions } from '@specemit/sdk-generator-shared/generator/artifact-workflows/contracts.types'
import type { McpReadmeFacts } from './mcp-package.types'

/**
 * Describe the resources the package generates itself.
 * @param resources - Resource paths without extension under `src/`.
 * @param sdkName - Name of the SDK package.
 * @returns One list item, or nothing when every tool uses the SDK's resources.
 */
const ownResources = (resources: readonly string[], sdkName: string): string =>
  resources.length === 0
    ? ''
    : `- \`src/resources/\` holds the resources whose tools differ from \`${sdkName}\`, for example because credentials are not tool inputs or files are sent as base64: ${resources.map((resource) => `\`${resource.replace(/^resources\//, '')}\``).join(', ')}.\n`

/**
 * Write the README.
 * @param options - Package options.
 * @param facts - What the package contains.
 * @returns Markdown text.
 */
export const packageReadme = (
  { name, sdk, packageManager }: McpPackageOptions,
  { tools, command, resources, hasEnvironment }: McpReadmeFacts,
): string => `# ${name}

MCP server with ${tools} tools, generated from the OpenAPI contract. It calls the API through \`${sdk.name}\`, a package of the same workspace.

## Install and run

Install from the root of the repository, then start the server from this folder:

\`\`\`bash
${packageManager} install
${packageManager} run start
\`\`\`

The server runs from its TypeScript source; there is no build. \`start\` serves HTTP at \`http://127.0.0.1:8787/mcp\`, with a health check at \`/health\`. \`start:stdio\` uses stdio.

An MCP client that launches the server should run this command in this folder, without a package manager in between, because stdout must hold only protocol messages:

\`\`\`bash
${command}
\`\`\`

## Settings

The start scripts load \`.env\` from this folder when it exists. ${hasEnvironment ? '`.env.example` lists the variables, without credential values.' : 'This contract needs none to start.'} \`SPECEMIT_MCP_PORT\` and \`SPECEMIT_MCP_HOST\` set the HTTP address.

\`SPECEMIT_MCP_TOKEN\` is optional inbound protection for \`/mcp\`; it is not an API credential. When set, clients must send \`Authorization: Bearer <token>\`. For remote exposure, set it or authenticate at a TLS reverse proxy, then configure \`SPECEMIT_MCP_ALLOWED_HOSTS\` and \`SPECEMIT_MCP_ALLOWED_ORIGINS\`.

## Project structure

- \`src/index.ts\` selects stdio or HTTP and owns process startup and shutdown.
- \`src/server.ts\` creates the MCP server and registers each tool.
- \`src/tools/\` names the SDK operations that are tools, with their titles and descriptions.
${ownResources(resources, sdk.name)}- \`src/mcp/\` turns SDK operations into tools and their results into tool responses.
- \`src/utils/\` reads the HTTP configuration and limits request size.

A tool takes the input of the method it calls. Request bodies use the \`body\` property. Inline files use base64 with optional \`filename\` and \`contentType\` fields; local paths and URLs are never read.
`
