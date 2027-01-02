/**
 * Runs the built CLI's `init` in a project and answers the questions as a user
 * would: the SDK and the MCP server, the suggested folders and names, the apps
 * that are there, and the install.
 */
import path from 'node:path'
import * as Effect from 'effect/Effect'
import { specification } from './project.files'
import type { ProjectContext } from './kind.types'
import { Terminal } from './terminal.service'
import type { TerminalAnswer } from './terminal.types'

/** Accepts a suggestion or a selection. */
const enter = '\r'
/** Moves to the next choice. */
const down = '\u001b[B'
/** Selects or clears a choice. */
const space = ' '

/**
 * The answers for one kind.
 * @param project - Project and its kind.
 * @returns Each question with its keys, in order.
 */
const answers = ({ kind }: ProjectContext): ReadonlyArray<TerminalAnswer> => [
  { question: `This is a monorepo with ${kind.detected}.`, keys: enter },
  {
    question: 'Where is your OpenAPI spec?',
    keys: `./${specification}${enter}`,
  },
  {
    // `sdk` and `docs` are selected; clear `docs` and add `mcp`.
    question: 'What should Specemit generate?',
    keys: `${down}${space}${down.repeat(3)}${space}${enter}`,
  },
  { question: 'Folder for the SDK package?', keys: enter },
  { question: 'Folder for the MCP server package?', keys: enter },
  { question: 'Package name for the SDK?', keys: enter },
  { question: 'Package name for the MCP server?', keys: enter },
  {
    // The apps come first: `apps/web`, after `apps/site` when there is one.
    question: 'Which packages will use @acme/petstore?',
    keys: kind.viteApp ? `${space}${down}${space}${enter}` : `${space}${enter}`,
  },
  {
    question: `Run \`${kind.manager.command} install\``,
    keys: enter,
  },
]

/**
 * Set Specemit up in a project.
 * @param project - Project with an installed toolchain.
 * @param repository - Absolute root of this repository, whose built CLI runs.
 * @returns What `init` printed; `CommandFailed` when a question is missing or it exits non-zero.
 */
export const runSetup = Effect.fn('Monorepos.runSetup')(function* (
  project: ProjectContext,
  repository: string,
) {
  const terminal = yield* Terminal
  return yield* terminal.run({
    command: 'node',
    args: [path.join(repository, 'packages/cli/dist/bin.js'), 'init'],
    cwd: project.root,
    // `CI` would turn the questions off.
    env: { ...process.env, ...project.toolchain.env, CI: undefined },
    answers: answers(project),
  })
})
