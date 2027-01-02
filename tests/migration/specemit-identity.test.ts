import { readdir, readFile, stat } from 'node:fs/promises'
import { join, relative } from 'node:path'

import { describe, expect, test } from 'bun:test'

import { workspacePath } from '../helpers/workspace-package'

/**
 * Every first-party manifest belongs to the Specemit namespace, including private domains.
 * The published command-line workspace is the one exception: it is named `specemit`.
 */
const expectedWorkspaces = [
  { expectedName: '@specemit/root', path: '.' },
  { expectedName: '@specemit/docs', path: 'apps/docs' },
  { expectedName: '@specemit/guide', path: 'apps/guide' },
  { expectedName: 'specemit', path: 'packages/cli' },
  { expectedName: '@specemit/sdk-generator', path: 'packages/sdk-generator' },
  {
    expectedName: '@specemit/sdk-generator-config',
    path: 'packages/sdk-generator-config',
  },
  {
    expectedName: '@specemit/sdk-generator-core',
    path: 'packages/sdk-generator-core',
  },
  {
    expectedName: '@specemit/sdk-generator-mcp',
    path: 'packages/sdk-generator-mcp',
  },
  {
    expectedName: '@specemit/sdk-generator-postman',
    path: 'packages/sdk-generator-postman',
  },
  {
    expectedName: '@specemit/sdk-generator-scalar',
    path: 'packages/sdk-generator-scalar',
  },
  {
    expectedName: '@specemit/sdk-generator-shared',
    path: 'packages/sdk-generator-shared',
  },
  {
    expectedName: '@specemit/sdk-generator-specification',
    path: 'packages/sdk-generator-specification',
  },
  {
    expectedName: '@specemit/sdk-generator-templates',
    path: 'packages/sdk-generator-templates',
  },
  { expectedName: '@specemit/preview-viewer', path: 'packages/preview-viewer' },
  { expectedName: '@specemit/ui', path: 'packages/ui' },
] as const

/** Explicit domain edges keep identity verification independent of the manifests under test. */
const expectedEdges = {
  '@specemit/root': [
    '@specemit/sdk-generator',
    '@specemit/sdk-generator-shared',
    '@specemit/ui',
  ],
  '@specemit/docs': ['@specemit/ui'],
  '@specemit/guide': [],
  specemit: [
    '@specemit/preview-viewer',
    '@specemit/sdk-generator',
    '@specemit/sdk-generator-config',
    '@specemit/sdk-generator-core',
    '@specemit/sdk-generator-mcp',
    '@specemit/sdk-generator-postman',
    '@specemit/sdk-generator-scalar',
    '@specemit/sdk-generator-shared',
    '@specemit/sdk-generator-specification',
  ],
  '@specemit/sdk-generator': [
    '@specemit/sdk-generator-config',
    '@specemit/sdk-generator-core',
    '@specemit/sdk-generator-mcp',
    '@specemit/sdk-generator-postman',
    '@specemit/sdk-generator-scalar',
    '@specemit/sdk-generator-shared',
    '@specemit/sdk-generator-specification',
    '@specemit/sdk-generator-templates',
  ],
  '@specemit/sdk-generator-config': ['@specemit/sdk-generator-shared'],
  '@specemit/sdk-generator-core': [
    '@specemit/sdk-generator-config',
    '@specemit/sdk-generator-shared',
    '@specemit/sdk-generator-templates',
  ],
  '@specemit/sdk-generator-mcp': [
    '@specemit/sdk-generator-core',
    '@specemit/sdk-generator-shared',
    // Test-only: fixtures are canonicalized before tool mapping is asserted.
    '@specemit/sdk-generator-specification',
  ],
  '@specemit/sdk-generator-postman': [
    '@specemit/sdk-generator-shared',
    '@specemit/sdk-generator-specification',
  ],
  '@specemit/sdk-generator-scalar': [
    '@specemit/sdk-generator-shared',
    // Test-only: a spec canonicalizes its contract with the specification package.
    '@specemit/sdk-generator-specification',
  ],
  '@specemit/sdk-generator-shared': [],
  '@specemit/sdk-generator-specification': ['@specemit/sdk-generator-shared'],
  '@specemit/sdk-generator-templates': [],
  '@specemit/preview-viewer': ['@specemit/ui'],
  '@specemit/ui': [],
} satisfies Record<
  (typeof expectedWorkspaces)[number]['expectedName'],
  readonly string[]
>

const activeScanRoots = [
  'package.json',
  'bun.lock',
  'turbo.json',
  'konsistent.json',
  'tsconfig.json',
  'tsconfig.base.json',
  'tsconfig.root.json',
  'apps',
  'packages',
  'tests',
  'scripts',
  'README.md',
] as const

const activeOldNameExclusions = [
  'openspec/',
  'plans/evidence/',
  'repos/',
  'packages/sdk-generator/ARCHITECTURE.html',
  'packages/sdk-generator/generated/',
  'packages/sdk-generator/__generated/',
] as const

const oldNamespace = `@${'swto' + 'sdk'}`
const oldBrand = 'SWT' + 'OSDK'
const oldLower = 'swto' + 'sdk'

const readJson = async <T>(path: string): Promise<T> =>
  JSON.parse(await readFile(path, 'utf8')) as T

const pathExists = async (path: string): Promise<boolean> => {
  try {
    await stat(path)
    return true
  } catch {
    return false
  }
}

const collectFiles = async (path: string): Promise<string[]> => {
  if (!(await pathExists(path))) {
    return []
  }

  const stats = await stat(path)
  if (stats.isFile()) {
    return [path]
  }

  const entries = await readdir(path, { withFileTypes: true })
  const files = await Promise.all(
    entries.map((entry) => {
      const entryPath = join(path, entry.name)
      if (entry.isDirectory()) {
        if (
          [
            '.blume',
            '.next',
            '.turbo',
            'generated',
            '__generated__',
            'node_modules',
          ].includes(entry.name)
        ) {
          return []
        }
        return collectFiles(entryPath)
      }

      return entry.isFile() ? [entryPath] : []
    }),
  )

  return files.flat()
}

/** The only first-party workspace allowed outside the `@specemit/*` scope. */
const publishedCliWorkspace = 'specemit'

/** Workspaces imported through their manifest because they export no module entry. */
const manifestOnlyWorkspaces: readonly string[] = [
  publishedCliWorkspace,
  '@specemit/guide',
]

const isAllowedOldNamePath = (path: string): boolean =>
  activeOldNameExclusions.some((prefix) => path.startsWith(prefix))

describe('Specemit product identity migration', () => {
  test('renames all first-party workspaces and workspace dependency edges', async () => {
    const manifests = await Promise.all(
      expectedWorkspaces.map(async (workspace) => {
        const packageJson = await readJson<{
          dependencies?: Record<string, string>
          devDependencies?: Record<string, string>
          name?: string
        }>(workspacePath(workspace.path, 'package.json'))

        return { packageJson, workspace }
      }),
    )

    expect(manifests.map(({ packageJson }) => packageJson.name)).toEqual(
      expectedWorkspaces.map((workspace) => workspace.expectedName),
    )

    const dependencyNames = manifests.flatMap(({ packageJson }) => [
      ...Object.keys(packageJson.dependencies ?? {}),
      ...Object.keys(packageJson.devDependencies ?? {}),
    ])

    expect(
      dependencyNames.filter((name) => name.startsWith(oldNamespace)),
    ).toEqual([])
    for (const { packageJson, workspace } of manifests) {
      const dependencies = {
        ...packageJson.dependencies,
        ...packageJson.devDependencies,
      }
      const edges = Object.keys(dependencies)
        .filter((name) => name.startsWith('@specemit/'))
        .sort()
      expect(edges, workspace.expectedName).toEqual(
        expectedEdges[workspace.expectedName],
      )
      for (const edge of edges) expect(dependencies[edge]).toBe('workspace:*')
    }
  })

  test('keeps the published CLI as the only unscoped workspace', () => {
    expect(
      expectedWorkspaces
        .map((workspace) => workspace.expectedName)
        .filter((name) => !name.startsWith('@specemit/')),
    ).toEqual([publishedCliWorkspace])
  })

  test('resolves the new workspace import names without old namespace aliases', () => {
    for (const workspace of expectedWorkspaces.slice(1)) {
      // The CLI's entry points are built output and the guide is content with
      // no module entry, so resolve their manifests instead.
      const specifier = manifestOnlyWorkspaces.includes(workspace.expectedName)
        ? `${workspace.expectedName}/package.json`
        : workspace.expectedName
      expect(import.meta.resolve(specifier)).toContain(workspace.path)
    }

    expect(() => import.meta.resolve(`${oldNamespace}/contracts`)).toThrow()
  })

  test('keeps old product names out of active paths with explicit exclusions', async () => {
    const root = workspacePath()
    const files = (
      await Promise.all(
        activeScanRoots.map((scanRoot) =>
          collectFiles(workspacePath(scanRoot)),
        ),
      )
    )
      .flat()
      .map((path) => relative(root, path))
      .filter((path) => !isAllowedOldNamePath(path))

    const matches: string[] = []
    for (const file of files) {
      const source = await readFile(workspacePath(file), 'utf8')
      if (
        source.includes(oldNamespace) ||
        source.includes(oldBrand) ||
        source.includes(oldLower)
      ) {
        matches.push(file)
      }
    }

    expect(matches.sort()).toEqual([])
  })

  test('uses Specemit persisted identifiers and generated banner identity', async () => {
    const compilerSource = await readFile(
      workspacePath('packages/sdk-generator/src/generator/compiler/index.ts'),
      'utf8',
    )

    expect(compilerSource).toContain('@specemit/sdk-generator')
    expect(compilerSource).not.toContain(`${oldNamespace}/sdk-generator`)
  })
})
