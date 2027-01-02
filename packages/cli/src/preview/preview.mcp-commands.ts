/**
 * Commands of the preview's MCP view. A project of its own is installed and
 * built in its folder with Bun. A monorepo package is installed from the
 * repository's root, has no build, and is run through its `start` scripts with
 * the repository's package manager. Pure.
 */
import type { McpData } from '@specemit/preview-viewer'
import { mcpClientInstructions } from '@specemit/sdk-generator-shared/artifact-views'
import type { PackageManager } from '../services/workspace.types'
import type { McpPackageFolder } from './preview.types'

/** What the view shows about running the server. */
type McpUsage = Pick<McpData, 'clientConfig' | 'commands'>

/**
 * Build the arguments that start the server over stdio in its folder. They keep
 * the package manager from printing, because stdout may hold only the protocol.
 * @param packageManager - Package manager of the repository.
 * @param folder - Package folder as shown.
 * @returns Arguments for the package manager's command.
 */
const quietRun = (
  { name, dependencyRange }: PackageManager,
  folder: string,
): ReadonlyArray<string> => {
  switch (name) {
    case 'bun':
      return ['run', '--silent', `--cwd=${folder}`, 'start:stdio']
    case 'npm':
      return ['--prefix', folder, 'run', '--silent', 'start:stdio']
    case 'pnpm':
      return ['--dir', folder, '--silent', 'run', 'start:stdio']
    case 'yarn': {
      const run = ['--cwd', folder, 'run', 'start:stdio']
      // Only Yarn 1, the one without `workspace:`, prints a banner and has the flag.
      return dependencyRange === '*' ? ['--silent', ...run] : run
    }
  }
}

/**
 * Write the settings of an MCP host such as Claude Desktop or Cursor.
 * @param name - Server name.
 * @param transport - Transport the server was generated for.
 * @param command - Command that starts it over stdio.
 * @param args - Arguments of that command.
 * @returns JSON text for the host's `mcpServers` setting.
 */
const clientConfig = (
  name: string,
  transport: McpData['transport'],
  command: string,
  args: ReadonlyArray<string>,
): string => {
  const server =
    transport === 'stdio'
      ? { command, args }
      : { url: 'http://127.0.0.1:8787/mcp' }
  return JSON.stringify({ mcpServers: { [name]: server } }, null, 2)
}

/**
 * Describe how to run a server that is a project of its own.
 * @param name - Server name.
 * @param transport - Transport it was generated for.
 * @param folder - Its folder as shown.
 * @returns Commands and client settings.
 */
export const projectUsage = (
  name: string,
  transport: McpData['transport'],
  folder: string,
): McpUsage => {
  const commands = mcpClientInstructions(transport)
  return {
    commands: {
      build: commands.buildCommand,
      start: commands.startCommand ?? null,
      health: commands.healthUrl ?? null,
      inspect: commands.inspectorCommand,
      connection: commands.connection,
    },
    clientConfig: clientConfig(name, transport, 'bun', [
      'run',
      `${folder}/src/index.ts`,
    ]),
  }
}

/**
 * Describe how to run a server that is a monorepo package.
 * @param name - Server name.
 * @param transport - Transport it was generated for.
 * @param mcpPackage - Its folder and the repository's package manager.
 * @returns Commands and client settings, with an install command and no build.
 */
export const packageUsage = (
  name: string,
  transport: McpData['transport'],
  { display, packageManager }: McpPackageFolder,
): McpUsage => {
  const commands = mcpClientInstructions(transport)
  const { name: manager } = packageManager
  const args = quietRun(packageManager, display)
  const runner = manager === 'bun' ? 'bunx' : 'npx'
  return {
    commands: {
      install: `${manager} install`,
      build: null,
      start:
        transport === 'stdio' ? null : `cd ${display}\n${manager} run start`,
      health: commands.healthUrl ?? null,
      inspect:
        transport === 'stdio'
          ? `${runner} @modelcontextprotocol/inspector -- ${manager} ${args.join(' ')}`
          : commands.inspectorCommand.replace('bunx', runner),
      connection: commands.connection,
    },
    clientConfig: clientConfig(name, transport, manager, args),
  }
}
