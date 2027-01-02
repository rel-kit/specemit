/**
 * Runs the monorepo's own package manager so the new packages are linked.
 * Its output goes straight to the user's terminal. A missing command and a
 * failed install become one `InstallFailed`; the files are written by then,
 * so the message says how to try again.
 */
import * as Effect from 'effect/Effect'
import * as ChildProcess from 'effect/process/ChildProcess'
import { ChildProcessSpawner } from 'effect/process/ChildProcessSpawner'
import { InstallFailed } from '../errors'
import { WorkingDirectory } from '../services/working-directory'
import type { WorkspaceInfo } from '../services/workspace.types'

/**
 * Name the command that installs the workspace.
 * @param workspace - The monorepo.
 * @returns The command as a user types it, such as `bun install`.
 */
export const installCommand = ({ packageManager }: WorkspaceInfo): string =>
  `${packageManager.name} install`

/**
 * Install the workspace at its root.
 * @param workspace - The monorepo.
 * @returns Completion once the package manager exits with 0; `InstallFailed` (exit 1) otherwise. Interrupting stops the process.
 */
export const runInstall = Effect.fn('setup.install')(function* (
  workspace: WorkspaceInfo,
) {
  const spawner = yield* ChildProcessSpawner
  const command = installCommand(workspace)
  const { name } = workspace.packageManager
  // Windows installs npm, pnpm and Yarn as `.cmd` files, which only `cmd` can start.
  const [executable, args] =
    process.platform === 'win32'
      ? (['cmd', ['/d', '/c', name, 'install']] as const)
      : ([name, ['install']] as const)
  const code = yield* spawner
    .spawn(
      ChildProcess.make(executable, [...args], {
        cwd: yield* WorkingDirectory,
        stdin: 'inherit',
        stdout: 'inherit',
        stderr: 'inherit',
      }),
    )
    .pipe(
      Effect.flatMap((child) => child.exitCode),
      Effect.mapError(
        (error) => new InstallFailed({ command, detail: error.message }),
      ),
    )
  if (code !== 0)
    return yield* new InstallFailed({ command, detail: `exit code ${code}` })
}, Effect.scoped)
