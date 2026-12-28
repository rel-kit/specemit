/** The MCP view: setup steps, environment variables, the tool explorer and the server's files. */
import { DownloadList } from '../download-list'
import { GetStarted } from '../mcp/get-started'
import { ToolExplorer } from '../mcp/tool-explorer'
import type { McpData } from '../preview-data.types'
import { ViewPage } from './view-page'

/** Transport names as the guide words them. */
const transports: Readonly<Record<McpData['transport'], string>> = {
  stdio: 'It runs over stdio: the client starts it as a local process.',
  'streamable-http':
    'It runs over HTTP: you start it, and clients connect to it.',
  both: 'It runs over stdio and over HTTP.',
}

/** The variables the server reads. */
const Environment = ({ names }: { readonly names: ReadonlyArray<string> }) =>
  names.length === 0 ? (
    <p className="mt-3">This server needs no environment variables.</p>
  ) : (
    <>
      <p className="mt-3">
        Set these before you start the server, or in the client’s settings. The
        server folder has an <code>.env.example</code>.
      </p>
      <ul>
        {names.map((name) => (
          <li key={name}>
            <code>{name}</code>
          </li>
        ))}
      </ul>
    </>
  )

/** The MCP view. */
export const McpView = ({
  apiTitle,
  mcp,
}: {
  readonly apiTitle: string
  readonly mcp: McpData
}) => (
  <ViewPage
    intro={`An MCP server that lets AI clients call ${apiTitle}. ${transports[mcp.transport]}`}
    label="MCP server"
    title={mcp.name}
  >
    <h2 className="mb-6">Get started</h2>
    <GetStarted mcp={mcp} />
    <h2 className="!mt-2">Environment variables</h2>
    <Environment names={mcp.environment} />
    <h2 className="mb-5">Tools</h2>
    {mcp.tools ? (
      <ToolExplorer components={mcp.components} tools={mcp.tools} />
    ) : (
      <p>
        To list the tools here, generate the <code>openapi</code> or{' '}
        <code>scalar</code> output together with <code>mcp</code>.
      </p>
    )}
    <h2 className="mb-5">Files</h2>
    <DownloadList files={mcp.files} />
  </ViewPage>
)
