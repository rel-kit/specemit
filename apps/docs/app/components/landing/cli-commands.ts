/**
 * The single list of `specemit` commands the landing page shows: the
 * install-and-run command, the quick-start steps, the unattended commands the
 * agent prompt uses, and every row of the command reference. Landing components look commands up here and never spell a command
 * themselves, so `tests/ui/landing-commands.test.ts` can prove every command
 * and flag exists in the CLI's command tree, and the guide's coverage check
 * (phase 7) can read the same list. Plain data with no runtime dependency on
 * the CLI package.
 */
import type {
  CliCommand,
  CliCommandId,
  CliReferenceGroup,
} from './cli-commands.types'
export type * from './cli-commands.types'

/** The specification path every example uses. */
const spec = './openapi.yaml'

/** Every command the page shows. */
export const cliCommands = {
  start: { id: 'start', path: [], args: [] },
  sdk: { id: 'sdk', path: ['sdk'], args: [spec] },
  docs: { id: 'docs', path: ['docs'], args: [spec] },
  scalar: { id: 'scalar', path: ['scalar'], args: [spec] },
  postman: { id: 'postman', path: ['postman'], args: [spec] },
  mcp: { id: 'mcp', path: ['mcp'], args: [spec] },
  generate: {
    id: 'generate',
    path: ['generate'],
    args: [
      spec,
      ...['sdk', 'docs', 'scalar', 'postman', 'mcp'].flatMap((target) => [
        '-t',
        target,
      ]),
    ],
  },
  preview: { id: 'preview', path: ['preview'], args: [] },
  previewInstall: {
    id: 'previewInstall',
    path: ['preview'],
    args: ['--install'],
  },
  postmanSync: {
    id: 'postmanSync',
    path: ['postman', 'sync'],
    args: [spec, '--collection', './api.postman_collection.json'],
  },
  mcpServe: {
    id: 'mcpServe',
    path: ['mcp', 'serve'],
    args: [spec, '--read-only'],
  },
  generateFromConfig: {
    id: 'generateFromConfig',
    path: ['generate'],
    args: [],
  },
  generateDryRun: {
    id: 'generateDryRun',
    path: ['generate'],
    args: ['--dry-run'],
  },
  init: { id: 'init', path: ['init'], args: [] },
  inspect: { id: 'inspect', path: ['inspect'], args: [spec] },
  convert: { id: 'convert', path: ['convert'], args: [spec] },
  schema: {
    id: 'schema',
    path: ['schema'],
    args: ['./user.schema.json', '--to', 'zod'],
  },
  agentInspect: {
    id: 'agentInspect',
    path: ['inspect'],
    args: [spec, '--json'],
  },
  agentDryRun: {
    id: 'agentDryRun',
    path: ['generate'],
    args: [spec, '-t', 'sdk', '-t', 'docs', '--dry-run', '--json'],
  },
  agentGenerate: {
    id: 'agentGenerate',
    path: ['generate'],
    args: [spec, '-t', 'sdk', '-t', 'docs', '--json'],
  },
} as const satisfies { readonly [Id in CliCommandId]: CliCommand & { id: Id } }

/**
 * The exact text of a command, as displayed and as copied.
 * @param command - The command to render.
 * @returns One line such as `npx specemit sdk ./openapi.yaml`.
 */
export const commandText = (command: CliCommand): string =>
  ['npx', 'specemit', ...command.path, ...command.args].join(' ')

/** Every command of the CLI, grouped by what a developer is doing. */
export const commandReference: ReadonlyArray<CliReferenceGroup> = [
  {
    title: 'Set up and check',
    entries: [
      {
        id: 'init',
        summary: 'Write specemit.config.ts from your answers.',
      },
      {
        id: 'inspect',
        summary: 'Validate a spec and report its operations and diagnostics.',
      },
      {
        id: 'convert',
        summary: 'Write the normalized OpenAPI 3.1 document.',
      },
    ],
  },
  {
    title: 'Generate',
    entries: [
      {
        id: 'generateFromConfig',
        summary: 'Write every target in your config, in one run.',
      },
      {
        id: 'sdk',
        summary: 'Write a typed client to sdk/.',
      },
      {
        id: 'docs',
        summary: 'Write Blume pages to docs/.',
      },
      {
        id: 'scalar',
        summary: 'Write an offline API reference to scalar/.',
      },
      {
        id: 'postman',
        summary: 'Write a v2.1 collection to postman/.',
      },
      {
        id: 'mcp',
        summary: 'Write an MCP server project to mcp/.',
      },
      {
        id: 'schema',
        summary: 'Turn a JSON Schema into Zod or TypeScript.',
      },
    ],
  },
  {
    title: 'Run and update',
    entries: [
      {
        id: 'preview',
        summary: 'Open one local site for everything you generated.',
      },
      {
        id: 'mcpServe',
        summary: 'Serve the MCP tools on 127.0.0.1 without writing a project.',
      },
      {
        id: 'postmanSync',
        summary: 'Update an existing collection and keep its scripts.',
      },
    ],
  },
]
