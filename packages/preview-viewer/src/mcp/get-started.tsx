/** The MCP setup guide: install the server and build it unless it is a monorepo package, start it, connect a client and test it with the Inspector. */
import { CodePanel } from '../markdown/code-panel'
import type { McpData } from '../preview-data.types'
import type { Step } from './get-started.types'

/**
 * The first step: get the server ready to start.
 * @param projectPath - Server folder.
 * @param commands - Commands of the server.
 * @returns An install from the repository's root for a monorepo package, otherwise an install and build in the server's folder.
 */
const setupStep = (
  projectPath: string,
  { build, install }: McpData['commands'],
): Step =>
  install === undefined
    ? {
        title: 'Install and build the server',
        text: 'Run this from the folder you ran Specemit in.',
        code: `cd ${projectPath}\n${build ?? ''}`,
        codeTitle: 'Build',
        language: 'bash',
      }
    : {
        title: 'Install the workspace',
        text: (
          <>
            Run this from the root of the repository. The server is the package
            in <code>{projectPath}</code> and runs from its source.
          </>
        ),
        code: install,
        codeTitle: 'Install',
        language: 'bash',
      }

/**
 * The steps for a server's transport.
 * @param mcp - The generated server.
 * @returns Steps in order; only an HTTP server has a start step.
 */
const stepsFor = ({
  clientConfig,
  commands,
  projectPath,
  transport,
}: McpData): Step[] => [
  setupStep(projectPath, commands),
  ...(commands.start
    ? [
        {
          title: 'Start the HTTP server',
          text: (
            <>
              Keep this terminal open. The server is ready when{' '}
              <code>{commands.health}</code> answers.
            </>
          ),
          code: commands.start,
          codeTitle: 'Start',
          language: 'bash' as const,
        },
      ]
    : []),
  {
    title: 'Connect your MCP client',
    text:
      transport === 'stdio' ? (
        <>
          Add this to the settings of Claude Desktop, Cursor or another MCP
          client, then restart it. Clients start the server from their own
          folder, so replace <code>{projectPath}</code> with the full path of
          that folder.
        </>
      ) : (
        'Add this to the settings of Cursor or another MCP client that connects over HTTP, then restart it.'
      ),
    code: clientConfig,
    codeTitle: 'MCP client settings',
    language: 'json',
  },
  {
    title: 'Test it with MCP Inspector',
    text: commands.connection,
    code: commands.inspect,
    codeTitle: 'Inspect',
    language: 'bash',
  },
]

/** The numbered setup steps. */
export const GetStarted = ({ mcp }: { readonly mcp: McpData }) => (
  <ol className="!m-0 !list-none !p-0">
    {stepsFor(mcp).map((step, index, steps) => (
      <li
        className="relative grid grid-cols-[2rem_minmax(0,1fr)] gap-x-4 pb-8"
        key={step.title}
      >
        {index < steps.length - 1 ? (
          <span
            aria-hidden="true"
            className="absolute bottom-0 left-4 top-10 w-px bg-slate-200"
          />
        ) : null}
        <span
          aria-hidden="true"
          className="grid size-8 place-items-center rounded-full border border-slate-200 bg-white text-sm font-semibold"
        >
          {index + 1}
        </span>
        <div className="min-w-0">
          <h3 className="!mt-0 !text-lg !leading-8">{step.title}</h3>
          <p className="text-slate-600">{step.text}</p>
          <CodePanel
            className="mb-0 mt-3"
            code={step.code}
            language={step.language}
            title={step.codeTitle}
          />
        </div>
      </li>
    ))}
  </ol>
)
