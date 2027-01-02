/**
 * Spec for the edits `Workspace` prepares: a workspace entry and a dependency.
 * Each expected file is written out in full, so a changed comment, blank line
 * or indentation fails. Also checks that preparing writes nothing and that a
 * failed write names the file and leaves it as it was.
 */
import { expect, it } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import * as Option from 'effect/Option'
import { Workspace } from '../../src/services/workspace.service'
import { snapshot } from '../support/files'
import { atRoot, inspectSome, repository } from '../support/workspace'
import type { RepositoryFiles } from '../support/workspace.types'

/** The member every repository here has. */
const docs = { 'apps/docs/package.json': { name: 'docs' } }

/**
 * Prepare entries for two package folders and write them.
 * @param files - Repository files.
 * @param file - File whose new text is returned.
 * @returns The file's text after the edit.
 */
const addFolders = (files: RepositoryFiles, file: string) =>
  Effect.gen(function* () {
    const root = yield* repository({ ...docs, ...files })
    const info = yield* inspectSome(root)
    const before = yield* snapshot(root)
    const service = yield* atRoot(root, Workspace)
    const edit = yield* atRoot(
      root,
      service.prepareEntries(info, ['./packages/petstore', 'packages/mcp/']),
    )
    expect(yield* snapshot(root)).toEqual(before)
    yield* atRoot(root, service.write(Option.getOrThrow(edit)))
    const after = yield* snapshot(root)
    expect(Object.keys(after)).toEqual(Object.keys(before))
    return after[file]
  })

/** Workspace files before and after adding `packages/petstore` and `packages/mcp`. */
const entryCases: ReadonlyArray<readonly [string, string, string, string]> = [
  [
    'a pnpm list with comments',
    'pnpm-workspace.yaml',
    '# members\npackages:\n    - "apps/*" # apps\n\n# settings\ncatalog:\n  zod:   4.4.3\n',
    '# members\npackages:\n    - "apps/*" # apps\n    - "packages/petstore"\n    - "packages/mcp"\n\n# settings\ncatalog:\n  zod:   4.4.3\n',
  ],
  [
    'a pnpm list without a final line break',
    'pnpm-workspace.yaml',
    "packages:\n- 'apps/*'",
    "packages:\n- 'apps/*'\n- 'packages/petstore'\n- 'packages/mcp'",
  ],
  [
    'a pnpm list on one line, with CRLF',
    'pnpm-workspace.yaml',
    'packages: [apps/*]\r\n',
    'packages: [apps/*, packages/petstore, packages/mcp]\r\n',
  ],
  [
    'a package.json list on one line',
    'package.json',
    '{\n\t"workspaces": ["apps/*"],\n\t"private": true\n}\n',
    '{\n\t"workspaces": ["apps/*", "packages/petstore", "packages/mcp"],\n\t"private": true\n}\n',
  ],
  [
    'a package.json list under packages',
    'package.json',
    '{\n  "workspaces": {\n    "packages": [\n      "apps/*"\n    ]\n  }\n}',
    '{\n  "workspaces": {\n    "packages": [\n      "apps/*",\n      "packages/petstore",\n      "packages/mcp"\n    ]\n  }\n}',
  ],
]

for (const [title, file, before, after] of entryCases)
  it.effect(`adds folders to ${title}`, () =>
    Effect.gen(function* () {
      const files = { 'package.json': '{}', [file]: before }
      expect(yield* addFolders(files, file)).toBe(after)
    }),
  )

/** Valid lists whose last item is not on one line with its `-`. */
const unusualLists = [
  'packages:\n  -\n    apps/*\n',
  'packages:\n  - >-\n    apps/*\nx: 1\n',
]

for (const list of unusualLists)
  it.effect(`refuses to edit ${JSON.stringify(list)}`, () =>
    Effect.gen(function* () {
      const root = yield* repository({
        ...docs,
        'package.json': {},
        'pnpm-workspace.yaml': list,
      })
      const info = yield* inspectSome(root)
      const error = yield* atRoot(
        root,
        Workspace.use((service) =>
          service.prepareEntries(info, ['packages/petstore']),
        ),
      ).pipe(Effect.flip)
      expect(error.path).toBe('pnpm-workspace.yaml')
      expect(error.detail).toContain('add packages/petstore by hand')
    }),
  )

it.effect('changes nothing when the folders are covered', () =>
  Effect.gen(function* () {
    const root = yield* repository({
      ...docs,
      'package.json': { workspaces: ['apps/*', 'packages/*'] },
    })
    const info = yield* inspectSome(root)
    const edit = yield* atRoot(
      root,
      Workspace.use((service) =>
        service.prepareEntries(info, ['packages/petstore', 'packages/mcp']),
      ),
    )
    expect(Option.isNone(edit)).toBe(true)
  }),
)

it.effect('leaves a leftover pnpm-workspace.yaml unchanged', () =>
  Effect.gen(function* () {
    const leftover = 'packages:\n  - libs/*\n'
    const files = {
      'package.json': { workspaces: ['apps/*'] },
      'bun.lock': '{}',
      'pnpm-workspace.yaml': leftover,
    }
    expect(yield* addFolders(files, 'pnpm-workspace.yaml')).toBe(leftover)
  }),
)

it.effect('a failed write names the file and keeps its contents', () =>
  Effect.gen(function* () {
    const root = yield* repository(docs)
    const error = yield* atRoot(
      root,
      Workspace.use((service) =>
        service.write({ path: 'missing/package.json', content: '{}' }),
      ),
    ).pipe(Effect.flip)
    expect(error._tag).toBe('Cli.OutputWriteFailed')
    expect(error.path).toBe('missing/package.json')
    const blocked = yield* atRoot(
      root,
      Workspace.use((service) => service.write({ path: 'apps', content: '' })),
    ).pipe(Effect.flip)
    expect(blocked.path).toBe('apps')
    expect(Object.keys(yield* snapshot(root))).toEqual([
      'apps/docs/package.json',
    ])
  }),
)
