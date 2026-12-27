/**
 * The single list of `specemit` commands the landing page shows: the
 * install-and-run command, one command per output (SDK, docs, Scalar, Postman,
 * MCP), the multi-target `generate`, `preview`, and the few commands the FAQ
 * names. Landing components look commands up here and never spell a command
 * themselves, so `tests/ui/landing-commands.test.ts` can prove every command
 * and flag exists in the CLI's command tree, and the guide's coverage check
 * (phase 7) can read the same list. Plain data with no runtime dependency on
 * the CLI package.
 */
import type {
  CliCommand,
  CliCommandId,
  CliOutputCard,
  CliRunner,
} from './cli-commands.types'
export type * from './cli-commands.types'

/** The specification path every example uses. */
const spec = './openapi.yaml'

/** The runners the hero offers, `npx` first because it needs only Node.js. */
export const cliRunners: ReadonlyArray<CliRunner> = ['npx', 'bunx']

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
} as const satisfies { readonly [Id in CliCommandId]: CliCommand & { id: Id } }

/**
 * The exact text of a command, as displayed and as copied.
 * @param command - The command to render.
 * @param runner - How the CLI is run; `npx` unless the reader chose `bunx`.
 * @returns One line such as `npx specemit sdk ./openapi.yaml`.
 */
export const commandText = (
  command: CliCommand,
  runner: CliRunner = 'npx',
): string => [runner, 'specemit', ...command.path, ...command.args].join(' ')

/** One card per output, in the order the outputs section lists them. */
export const outputCards: ReadonlyArray<CliOutputCard> = [
  {
    target: 'sdk',
    title: 'TypeScript SDK',
    folder: 'sdk/',
    summary:
      'A typed client for every operation, with request and response models and its own package.json.',
    options: [
      { flag: '--client', value: 'fetch|axios|node|xhr|angular' },
      { flag: '--language', value: 'typescript|javascript' },
      { flag: '--package-name', value: '<name>' },
    ],
  },
  {
    target: 'docs',
    title: 'Documentation',
    folder: 'docs/',
    summary:
      'Markdown and MDX pages for Blume: an overview, SDK setup, and a page per tag and operation with parameters, examples and the SDK call.',
    options: [
      { flag: '--title', value: '<text>' },
      { flag: '--base-path', value: '<route>' },
      { flag: '--no-blume-config' },
    ],
  },
  {
    target: 'scalar',
    title: 'Scalar reference',
    folder: 'scalar/',
    summary:
      'An interactive API reference that works offline: static viewer files, the pinned Scalar bundle and your normalized openapi.json.',
    options: [{ flag: '--no-server' }],
  },
  {
    target: 'postman',
    title: 'Postman collection',
    folder: 'postman/',
    summary:
      'A Postman v2.1 collection with requests grouped by tag or path and examples taken from your spec.',
    options: [
      { flag: '--folders', value: 'tags|paths' },
      { flag: '--examples', value: 'example|schema' },
      { flag: '--include-auth' },
    ],
  },
  {
    target: 'mcp',
    title: 'MCP server',
    folder: 'mcp/',
    summary:
      'A standalone MCP server project with one tool per selected operation, over stdio or Streamable HTTP.',
    options: [
      { flag: '--transport', value: 'stdio|streamable-http|both' },
      { flag: '--tag', value: '<tag>' },
      { flag: '--read-only' },
    ],
  },
]
