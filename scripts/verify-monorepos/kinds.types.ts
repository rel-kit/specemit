/** Types for the supported monorepo kinds in `kinds.ts`. */

/** Names `--only` accepts, one per supported kind of monorepo. */
export type KindName =
  | 'bun-turbo'
  | 'pnpm'
  | 'npm'
  | 'yarn-1'
  | 'yarn-4'
  | 'nx'
  | 'lerna'

/** The project's own commands, which must pass before and after the setup. */
export type TaskName = 'lint' | 'check-types' | 'build' | 'format:check'

/** The package manager of a kind. */
export type Manager = {
  /** Command the repository uses, such as `pnpm`. */
  readonly command: string
  /** Value of `packageManager` in the root `package.json`. */
  readonly version: string
  /** npm package that provides the command; absent when the running Bun does. */
  readonly package?: string
  /** Arguments of an install that must not change the lockfile. */
  readonly frozenInstall: ReadonlyArray<string>
  /** Lockfile at the root. */
  readonly lockfile: string
  /** Range that links an app to a package of the workspace. */
  readonly workspaceRange: string
}

/** One kind of monorepo the setup supports. */
export type MonorepoKind = {
  /** Name for `--only` and the output. */
  readonly name: KindName
  /** Tools as `init` names them in its first question. */
  readonly detected: string
  /** Its package manager. */
  readonly manager: Manager
  /**
   * Root script that runs a task in every package that has it.
   * @param task - Script name.
   * @returns The command line.
   */
  readonly runTask: (task: TaskName) => string
  /** Root development dependencies beside Prettier. */
  readonly tools: Readonly<Record<string, string>>
  /** Files this kind needs, by path. */
  readonly files: Readonly<Record<string, string>>
  /** Whether the project also has a Vite app. */
  readonly viteApp: boolean
}
