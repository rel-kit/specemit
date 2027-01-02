/**
 * The seven kinds of monorepo `specemit init` supports, with pinned versions of
 * their tools. Nx and Lerna use npm workspaces. A kind only says what differs;
 * `project.files.ts` writes the same apps and packages for each.
 */
import type { KindName, Manager, MonorepoKind, TaskName } from './kinds.types'
export type * from './kinds.types'

/** npm, which three kinds share. */
const npm: Manager = {
  command: 'npm',
  version: 'npm@11.21.3',
  package: 'npm@11.21.3',
  frozenInstall: ['ci'],
  lockfile: 'package-lock.json',
  workspaceRange: '*',
}

/** The workspace file pnpm reads in place of `workspaces`. */
const pnpmWorkspace = 'packages:\n  - apps/*\n  - packages/*\n'

/** Every supported kind, in the order they run. */
export const kinds: ReadonlyArray<MonorepoKind> = [
  {
    name: 'bun-turbo',
    detected: 'Bun and Turbo',
    manager: {
      command: 'bun',
      version: `bun@${Bun.version}`,
      frozenInstall: ['install', '--frozen-lockfile'],
      lockfile: 'bun.lock',
      workspaceRange: 'workspace:*',
    },
    runTask: (task) => `turbo run ${task}`,
    tools: { turbo: '2.11.19' },
    files: {
      'turbo.json': JSON.stringify({
        tasks: {
          lint: {},
          'check-types': {},
          build: { outputs: ['dist/**'] },
        },
      }),
    },
    viteApp: false,
  },
  {
    name: 'pnpm',
    detected: 'pnpm',
    manager: {
      command: 'pnpm',
      version: 'pnpm@11.29.2',
      package: 'pnpm@11.29.2',
      frozenInstall: ['install', '--frozen-lockfile'],
      lockfile: 'pnpm-lock.yaml',
      workspaceRange: 'workspace:*',
    },
    runTask: (task) => `pnpm -r run ${task}`,
    tools: {},
    files: { 'pnpm-workspace.yaml': pnpmWorkspace },
    viteApp: true,
  },
  {
    name: 'npm',
    detected: 'npm',
    manager: npm,
    runTask: (task) => `npm run ${task} --workspaces --if-present`,
    tools: {},
    files: {},
    viteApp: false,
  },
  {
    name: 'yarn-1',
    detected: 'Yarn',
    manager: {
      command: 'yarn',
      version: 'yarn@1.22.22',
      package: 'yarn@1.22.22',
      frozenInstall: ['install', '--frozen-lockfile'],
      lockfile: 'yarn.lock',
      workspaceRange: '*',
    },
    // `yarn workspaces run` stops at the first package without the script.
    runTask: (task) =>
      `yarn workspace web run ${task} && yarn workspace @acme/ui run ${task}`,
    tools: {},
    files: {},
    viteApp: false,
  },
  {
    name: 'yarn-4',
    detected: 'Yarn',
    manager: {
      command: 'yarn',
      version: 'yarn@4.19.0',
      package: '@yarnpkg/cli-dist@4.19.0',
      frozenInstall: ['install', '--immutable'],
      lockfile: 'yarn.lock',
      workspaceRange: 'workspace:*',
    },
    runTask: (task) => `yarn workspaces foreach -A run ${task}`,
    tools: {},
    files: { '.yarnrc.yml': 'nodeLinker: node-modules\n' },
    viteApp: false,
  },
  {
    name: 'nx',
    detected: 'npm and Nx',
    manager: npm,
    runTask: (task) => `nx run-many -t ${task}`,
    tools: { nx: '24.2.1' },
    files: { 'nx.json': '{}' },
    viteApp: false,
  },
  {
    name: 'lerna',
    // Lerna needs nothing of its own, so the question does not name it.
    detected: 'npm',
    manager: npm,
    runTask: (task) => `lerna run ${task}`,
    tools: { lerna: '10.1.3' },
    files: {
      'lerna.json': JSON.stringify({ version: 'independent' }),
    },
    viteApp: false,
  },
]

/** The project's own commands, in the order they run. */
export const tasks: ReadonlyArray<TaskName> = [
  'lint',
  'check-types',
  'build',
  'format:check',
]

/** Names of every kind. */
export const kindNames: ReadonlyArray<KindName> = kinds.map(({ name }) => name)
