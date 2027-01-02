/**
 * Spec for the dependency edit: the form each package manager accepts, the
 * position in `dependencies`, and entries that are already right or differ
 * (monorepo-setup, "Dependency form per package manager" and "Apps and
 * packages that use the SDK").
 */
import { expect, it } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import { Workspace } from '../../src/services/workspace.service'
import { atRoot, inspectSome, repository } from '../support/workspace'

/**
 * Prepare `@acme/petstore` as a dependency of `apps/docs`.
 * @param packageJson - The member's `package.json` text.
 * @param packageManager - The root's `packageManager` field.
 * @returns The prepared dependency edit.
 */
const prepare = (packageJson: string, packageManager = 'bun@1.3.10') =>
  Effect.gen(function* () {
    const root = yield* repository({
      'package.json': { packageManager, workspaces: ['apps/*'] },
      'pnpm-workspace.yaml': 'packages:\n  - apps/*\n',
      'apps/docs/package.json': packageJson,
    })
    const info = yield* inspectSome(root)
    const [member] = info.members
    if (!member) return yield* Effect.die(new Error('no member was found'))
    return yield* atRoot(
      root,
      Workspace.use((service) =>
        service.prepareDependency(info, member, '@acme/petstore'),
      ),
    )
  })

/** Package managers with the dependency form they accept. */
const forms = [
  ['pnpm@10.0.0', 'workspace:*'],
  ['bun@1.3.10', 'workspace:*'],
  ['yarn@4.5.0', 'workspace:*'],
  ['yarn@1.22.22', '*'],
  ['npm@11.0.0', '*'],
] as const

for (const [manager, range] of forms)
  it.effect(`writes ${range} for ${manager}`, () =>
    Effect.gen(function* () {
      expect(yield* prepare('{\n  "name": "docs"\n}\n', manager)).toEqual({
        kind: 'add',
        edit: {
          path: 'apps/docs/package.json',
          content: `{\n  "name": "docs",\n  "dependencies": {\n    "@acme/petstore": "${range}"\n  }\n}\n`,
        },
      })
    }),
  )

it.effect('inserts in alphabetical position and keeps the formatting', () =>
  Effect.gen(function* () {
    const edit = yield* prepare(
      '{\n\t"name": "docs",\n\t"files": ["a", "b"],\n\n\t"dependencies": {\n\t\t"@acme/core": "*",\n\t\t"zod": "4.4.3"\n\t}\n}\n',
    )
    expect(edit).toMatchObject({
      kind: 'add',
      edit: {
        content:
          '{\n\t"name": "docs",\n\t"files": ["a", "b"],\n\n\t"dependencies": {\n\t\t"@acme/core": "*",\n\t\t"@acme/petstore": "workspace:*",\n\t\t"zod": "4.4.3"\n\t}\n}\n',
      },
    })
  }),
)

it.effect('does nothing when the dependency is right', () =>
  Effect.gen(function* () {
    const edit = yield* prepare(
      '{"name":"docs","dependencies":{"@acme/petstore":"workspace:*"}}',
    )
    expect(edit).toEqual({ kind: 'unchanged' })
  }),
)

it.effect('reports another version and prepares its replacement', () =>
  Effect.gen(function* () {
    const edit = yield* prepare(
      '{\n  "name": "docs",\n  "dependencies": {\n    "@acme/petstore": "^1.0.0"\n  }\n}\n',
    )
    expect(edit).toEqual({
      kind: 'replace',
      group: 'dependencies',
      version: '^1.0.0',
      edit: {
        path: 'apps/docs/package.json',
        content:
          '{\n  "name": "docs",\n  "dependencies": {\n    "@acme/petstore": "workspace:*"\n  }\n}\n',
      },
    })
  }),
)

it.effect('moves the dependency out of another group', () =>
  Effect.gen(function* () {
    const edit = yield* prepare(
      '{\n  "name": "docs",\n  "devDependencies": {\n    "@acme/petstore": "workspace:*",\n    "vite": "7.0.0"\n  }\n}\n',
    )
    expect(edit).toMatchObject({
      kind: 'replace',
      group: 'devDependencies',
      version: 'workspace:*',
      edit: {
        content:
          '{\n  "name": "docs",\n  "devDependencies": {\n    "vite": "7.0.0"\n  },\n  "dependencies": {\n    "@acme/petstore": "workspace:*"\n  }\n}\n',
      },
    })
  }),
)

it.effect('removes a group whose only entry moved', () =>
  Effect.gen(function* () {
    const edit = yield* prepare(
      '{\n  "name": "docs",\n  "devDependencies": {\n    "@acme/petstore": "workspace:*"\n  }\n}\n',
    )
    expect(edit).toMatchObject({
      edit: {
        content:
          '{\n  "name": "docs",\n  "dependencies": {\n    "@acme/petstore": "workspace:*"\n  }\n}\n',
      },
    })
  }),
)
