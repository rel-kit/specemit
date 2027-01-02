/**
 * Spec for the package manager `Workspace.inspect` reports and the dependency
 * form that goes with it, for pnpm, npm, Yarn 1, later Yarn and Bun, and both
 * forms of `workspaces` (design decision 2).
 */
import { expect, it } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import { inspectSome, repository } from '../support/workspace'
import type { RepositoryFiles } from '../support/workspace.types'

/** One member package, shared by every repository below. */
const docs = { 'apps/docs/package.json': { name: 'docs' } }

/** Repositories with the package manager and dependency form they must give. */
const managers: ReadonlyArray<
  readonly [string, RepositoryFiles, string, string]
> = [
  [
    'pnpm',
    {
      'package.json': { name: 'acme' },
      'pnpm-workspace.yaml': 'packages:\n  - apps/*\n',
    },
    'pnpm',
    'workspace:*',
  ],
  [
    'npm by its lockfile',
    { 'package.json': { workspaces: ['apps/*'] }, 'package-lock.json': '{}' },
    'npm',
    '*',
  ],
  [
    'npm when nothing says otherwise',
    { 'package.json': { workspaces: ['apps/*'] } },
    'npm',
    '*',
  ],
  [
    'Yarn 1 by version',
    {
      'package.json': {
        packageManager: 'yarn@1.22.22+sha512.abc',
        workspaces: ['apps/*'],
      },
    },
    'yarn',
    '*',
  ],
  [
    'Yarn 1 by lockfile, with workspaces as an object',
    {
      'package.json': { workspaces: { packages: ['apps/*'], nohoist: [] } },
      'yarn.lock': '# yarn lockfile v1\n',
    },
    'yarn',
    '*',
  ],
  [
    'Yarn 4 by version',
    {
      'package.json': { packageManager: 'yarn@4.5.0', workspaces: ['apps/*'] },
    },
    'yarn',
    'workspace:*',
  ],
  [
    'later Yarn by lockfile',
    {
      'package.json': { workspaces: ['apps/*'] },
      'yarn.lock': '# generated\n\n__metadata:\n  version: 8\n',
    },
    'yarn',
    'workspace:*',
  ],
  [
    'later Yarn by .yarnrc.yml',
    {
      'package.json': { workspaces: ['apps/*'] },
      'yarn.lock': '',
      '.yarnrc.yml': 'nodeLinker: node-modules\n',
    },
    'yarn',
    'workspace:*',
  ],
  [
    'Bun',
    { 'package.json': { workspaces: ['apps/*'] }, 'bun.lock': '{}' },
    'bun',
    'workspace:*',
  ],
  [
    'packageManager before a lockfile',
    {
      'package.json': { packageManager: 'bun@1.3.10', workspaces: ['apps/*'] },
      'package-lock.json': '{}',
    },
    'bun',
    'workspace:*',
  ],
]

for (const [title, files, name, dependencyRange] of managers)
  it.effect(`detects ${title}`, () =>
    Effect.gen(function* () {
      const found = yield* inspectSome(yield* repository({ ...docs, ...files }))
      expect(found.packageManager).toEqual({ name, dependencyRange })
      expect(found.members.map((member) => member.folder)).toEqual([
        'apps/docs',
      ])
    }),
  )
