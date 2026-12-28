import { describe, expect, test } from 'bun:test'

import {
  assertNoImportViolations,
  findImportViolations,
  scanTypeScriptImports,
} from '../helpers/import-graph'
import {
  readWorkspacePackageJson,
  type WorkspacePackageJson,
  workspacePath,
} from '../helpers/workspace-package'

const applicationPackages = ['@specemit/docs', '@specemit/guide'] as const
/** The published CLI composes the shared packages and nothing may depend on it. */
const cliPackage = { name: 'specemit', path: 'packages/cli' } as const
const sharedPackages = [
  '@specemit/preview-viewer',
  '@specemit/sdk-generator',
  '@specemit/sdk-generator-config',
  '@specemit/sdk-generator-core',
  '@specemit/sdk-generator-mcp',
  '@specemit/sdk-generator-postman',
  '@specemit/sdk-generator-scalar',
  '@specemit/sdk-generator-shared',
  '@specemit/sdk-generator-specification',
  '@specemit/sdk-generator-templates',
  '@specemit/ui',
] as const

const dependencyRules = [
  {
    description: 'applications must not import from other applications',
    pattern: /^@specemit\/(?:docs|guide)\b/,
    root: workspacePath('apps'),
  },
  {
    description: 'shared packages must not import from application internals',
    pattern: /^(?:\.\.\/)*apps\//,
    root: workspacePath('packages'),
  },
  {
    description: 'workspaces must not import the published CLI',
    pattern: /^specemit(?:\/|$)/,
    root: workspacePath('packages'),
  },
  {
    description:
      'sdk generator must not depend on backend application internals',
    pattern: /^(?:\.\.\/)*apps\/docs\//,
    root: workspacePath('packages/sdk-generator'),
  },
]

const workspaceDependencyNames = (
  packageJson: WorkspacePackageJson,
): string[] => [
  ...Object.keys(packageJson.dependencies ?? {}),
  ...Object.keys(packageJson.devDependencies ?? {}),
  ...Object.keys(packageJson.peerDependencies ?? {}),
]

const sharedWorkspaceDependencies = async (
  workspace: string,
): Promise<string[]> =>
  workspaceDependencyNames(await readWorkspacePackageJson(workspace)).filter(
    (dependency) => (sharedPackages as readonly string[]).includes(dependency),
  )

describe('dependency direction', () => {
  test('blocks source imports that violate application and package ownership', async () => {
    for (const rule of dependencyRules) {
      await assertNoImportViolations(rule.root, [
        {
          description: rule.description,
          pattern: rule.pattern,
        },
      ])
    }
  })

  test('blocks application-to-application workspace dependencies', async () => {
    const applicationWorkspaces = [
      ['apps/docs', '@specemit/docs'],
      ['apps/guide', '@specemit/guide'],
    ] as const

    for (const [workspace, packageName] of applicationWorkspaces) {
      const dependencies = workspaceDependencyNames(
        await readWorkspacePackageJson(workspace),
      )
      const forbidden = dependencies.filter(
        (dependency) =>
          dependency !== packageName &&
          (applicationPackages as readonly string[]).includes(dependency),
      )

      expect(forbidden).toEqual([])
    }
  })

  test('blocks shared package imports from application internals', async () => {
    const violations = await findImportViolations(workspacePath('packages'), [
      {
        description: 'shared packages must not import relative app internals',
        pattern: /^(?:\.\.\/)+apps\//,
      },
      {
        description: 'shared packages must not import app workspaces',
        pattern: /^@specemit\/docs\b/,
      },
    ])

    expect(violations).toEqual([])
  })

  test('keeps the published CLI a leaf that only consumes shared packages', async () => {
    const workspaces = [
      'apps/docs',
      'apps/guide',
      ...sharedPackages.map(
        (name) => `packages/${name.slice('@specemit/'.length)}`,
      ),
    ]
    for (const workspace of workspaces) {
      const dependencies = workspaceDependencyNames(
        await readWorkspacePackageJson(workspace),
      )
      expect(dependencies, workspace).not.toContain(cliPackage.name)
    }

    const cliDependencies = workspaceDependencyNames(
      await readWorkspacePackageJson(cliPackage.path),
    ).filter((dependency) => dependency.startsWith('@specemit/'))
    expect(
      cliDependencies.filter(
        (dependency) =>
          !(sharedPackages as readonly string[]).includes(dependency),
      ),
    ).toEqual([])
  })

  test('keeps shared package workspace dependencies acyclic', async () => {
    const graph = new Map<string, string[]>(
      await Promise.all(
        sharedPackages.map(
          async (name) =>
            [
              name,
              await sharedWorkspaceDependencies(
                `packages/${name.slice('@specemit/'.length)}`,
              ),
            ] as [string, string[]],
        ),
      ),
    )

    const visiting = new Set<string>()
    const visited = new Set<string>()
    const cycles: string[][] = []

    const visit = (node: string, trail: string[]): void => {
      if (visiting.has(node)) {
        cycles.push([...trail, node])
        return
      }

      if (visited.has(node)) {
        return
      }

      visiting.add(node)

      for (const next of graph.get(node) ?? []) {
        visit(next, [...trail, node])
      }

      visiting.delete(node)
      visited.add(node)
    }

    for (const packageName of graph.keys()) {
      visit(packageName, [])
    }

    expect(cycles).toEqual([])
  })

  test('confirms apps consume shared packages only through workspace exports', async () => {
    const appImports = await scanTypeScriptImports(workspacePath('apps'))
    const directPackageImports = appImports.filter((moduleImport) =>
      /^(?:\.\.\/)+packages\//.test(moduleImport.moduleSpecifier),
    )

    expect(directPackageImports).toEqual([])
  })
})
