/**
 * Tests one kind of monorepo from an empty folder to a working SDK and MCP
 * server. The project's own commands run before the setup, to prove that a
 * later failure is Specemit's, and again after it with an app that uses the
 * SDK. The folder is removed when the scope closes, also after a failure.
 */
import path from 'node:path'
import * as Console from 'effect/Console'
import * as Effect from 'effect/Effect'
import * as FileSystem from 'effect/FileSystem'
import { CommandRunner } from '../verify-cli-package/command-runner.service'
import { OutputFailed } from '../verify-cli-package/verify.errors'
import { requireClean, step } from '../verify-cli-package/verify.step'
import { startApi } from './api-server'
import type { ProjectContext } from './kind.types'
import { tasks } from './kinds'
import type { MonorepoKind } from './kinds.types'
import { callMcpTool } from './mcp.check'
import {
  expectedCall,
  petReply,
  projectFiles,
  sdkCalls,
  specification,
} from './project.files'
import { snapshotProject, writeProject } from './project'
import { setupProblems } from './setup.checks'
import { runSetup } from './setup.run'
import { prepareToolchain } from './toolchain'

/** Longest one command of a project may take; installs fill cold caches. */
const commandTimeout = 480_000

/**
 * Create the project and its toolchain in a temporary folder.
 * @param kind - Kind of monorepo.
 * @param repository - Absolute root of this repository, which holds the specification.
 * @returns The project, removed with the scope.
 */
const createProject = Effect.fn('Monorepos.createProject')(function* (
  kind: MonorepoKind,
  repository: string,
) {
  const fs = yield* FileSystem.FileSystem
  const { root, tools } = yield* Effect.gen(function* () {
    const created = yield* fs.makeTempDirectoryScoped({
      prefix: `specemit-${kind.name}-`,
    })
    const base = yield* fs.realPath(created)
    const folders = {
      root: path.join(base, 'project'),
      tools: path.join(base, 'tools'),
    }
    yield* fs.makeDirectory(folders.root)
    yield* fs.makeDirectory(folders.tools)
    yield* fs.copyFile(
      path.join(repository, 'packages/sdk-generator/fixtures/petstore-v3.json'),
      path.join(folders.root, specification),
    )
    return folders
  }).pipe(
    Effect.mapError(
      (error) =>
        new OutputFailed({ path: 'temporary folder', detail: error.message }),
    ),
  )
  yield* writeProject(root, projectFiles(kind))
  const toolchain = yield* prepareToolchain(kind, tools)
  return { kind, root, toolchain } satisfies ProjectContext
})

/**
 * Run a command of the project's package manager.
 * @param project - Project.
 * @param args - Arguments.
 * @param folder - Folder below the root to run it in.
 * @returns Its result; `CommandFailed` on a non-zero exit.
 */
const manage = (
  { root, toolchain }: ProjectContext,
  args: ReadonlyArray<string>,
  folder = '.',
) =>
  Effect.flatMap(CommandRunner, (runner) =>
    runner.succeed({
      command: toolchain.command,
      args,
      cwd: path.join(root, folder),
      env: toolchain.env,
      timeoutMs: commandTimeout,
    }),
  )

/**
 * Run the project's own frozen install and commands.
 * @param project - Project.
 * @param when - `before` or `after` the setup, for the names of the steps.
 * @returns Nothing; `CheckFailed` names the first command that fails.
 */
const ownCommands = Effect.fn('Monorepos.ownCommands')(function* (
  project: ProjectContext,
  when: string,
) {
  yield* step(
    `${when}: frozen install`,
    manage(project, project.kind.manager.frozenInstall),
  )
  for (const task of tasks)
    yield* step(`${when}: ${task}`, manage(project, ['run', task]))
})

/**
 * Run the built app and the MCP server against a local API.
 * @param project - Project after the setup, with its apps built.
 * @returns Nothing; `CheckFailed` when a call does not arrive as expected.
 */
const makeCalls = Effect.fn('Monorepos.makeCalls')(function* (
  project: ProjectContext,
) {
  const runner = yield* CommandRunner
  const api = yield* startApi
  const arrived = Effect.sync(() => {
    const calls = api.takeCalls().join(', ')
    return calls === expectedCall
      ? []
      : [`The API received "${calls}", expected "${expectedCall}"`]
  })
  yield* requireClean(
    'the built app calls the API under Node',
    Effect.gen(function* () {
      const { stdout } = yield* runner.succeed({
        command: 'node',
        args: ['apps/web/dist/index.mjs'],
        cwd: project.root,
        env: { API_URL: api.url },
      })
      const printed = stdout.trim() === JSON.stringify(petReply)
      return [
        ...(printed ? [] : [`The app printed ${stdout}`]),
        ...(yield* arrived),
      ]
    }),
  )
  yield* requireClean(
    'an MCP tool calls the API',
    Effect.andThen(
      callMcpTool({
        folder: path.join(project.root, 'packages/mcp'),
        ...project.toolchain,
        apiUrl: api.url,
      }),
      arrived,
    ),
  )
})

/**
 * Test one kind.
 * @param kind - Kind of monorepo.
 * @param repository - Absolute root of this repository, with a built CLI.
 * @returns Nothing; `CheckFailed` names the first check that did not pass.
 */
export const verifyKind = Effect.fn('Monorepos.verifyKind')(function* (
  kind: MonorepoKind,
  repository: string,
) {
  yield* Console.log(`\n${kind.name}`)
  const project = yield* step(
    'create the project',
    createProject(kind, repository),
  )
  yield* step('install', manage(project, ['install']))
  yield* ownCommands(project, 'before')
  const before = yield* step('snapshot', snapshotProject(project.root))
  yield* step('specemit init', runSetup(project, repository))
  yield* requireClean('what init changed', setupProblems(project, before))
  yield* step(
    'use the SDK in the apps',
    writeProject(project.root, sdkCalls(kind)),
  )
  yield* ownCommands(project, 'after')
  yield* step(
    'type-check the MCP package',
    manage(project, ['run', 'check-types'], 'packages/mcp'),
  )
  yield* makeCalls(project)
}, Effect.scoped)
