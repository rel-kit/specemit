import { access } from 'node:fs/promises'
import { describe, expect, test } from 'bun:test'

import {
  assertWorkspaceScripts,
  readWorkspacePackageJson,
  workspacePath,
} from '../helpers/workspace-package'

type RequiredWorkspace = {
  name: string
  path: string
  ownerType: 'application' | 'shared-package'
  requiredEntryPoint: string
  verificationTarget: string
  requiredFiles: string[]
  requiredScripts: string[]
}

const requiredWorkspaces: RequiredWorkspace[] = [
  {
    name: '@specemit/docs',
    path: 'apps/docs',
    ownerType: 'application',
    requiredEntryPoint: 'app',
    verificationTarget: 'docs:check',
    requiredFiles: ['package.json', 'tsconfig.json'],
    requiredScripts: ['dev', 'check', 'typecheck', 'lint', 'build'],
  },
  {
    name: '@specemit/guide',
    path: 'apps/guide',
    ownerType: 'application',
    requiredEntryPoint: 'docs',
    verificationTarget: 'guide:check',
    requiredFiles: ['package.json', 'tsconfig.json', 'blume.config.ts'],
    requiredScripts: ['dev', 'check', 'typecheck', 'lint', 'build'],
  },
  {
    name: 'specemit',
    path: 'packages/cli',
    ownerType: 'shared-package',
    requiredEntryPoint: 'src/bin.ts',
    verificationTarget: 'cli:check',
    requiredFiles: [
      'package.json',
      'tsconfig.json',
      'tsup.config.ts',
      'src/index.ts',
      'src/bin.ts',
    ],
    requiredScripts: ['check', 'typecheck', 'test', 'build'],
  },
  {
    name: '@specemit/sdk-generator',
    path: 'packages/sdk-generator',
    ownerType: 'shared-package',
    requiredEntryPoint: 'src/index.ts',
    verificationTarget: 'sdk-generator:check',
    requiredFiles: ['package.json', 'tsconfig.json', 'src/index.ts'],
    requiredScripts: ['check', 'typecheck', 'test'],
  },
  {
    name: '@specemit/ui',
    path: 'packages/ui',
    ownerType: 'shared-package',
    requiredEntryPoint: 'src/index.ts',
    verificationTarget: 'ui:check',
    requiredFiles: ['package.json', 'tsconfig.json', 'src/index.ts'],
    requiredScripts: ['check', 'typecheck', 'lint', 'build'],
  },
]

const pathExists = async (...segments: string[]): Promise<boolean> => {
  try {
    await access(workspacePath(...segments))
    return true
  } catch {
    return false
  }
}

describe('workspace contract', () => {
  test('exposes the required workspace set', () => {
    expect(requiredWorkspaces.map((workspace) => workspace.path)).toEqual([
      'apps/docs',
      'apps/guide',
      'packages/cli',
      'packages/sdk-generator',
      'packages/ui',
    ])
  })

  test('names one targeted verification target per workspace', () => {
    expect(
      requiredWorkspaces.every((workspace) =>
        workspace.verificationTarget.endsWith(':check'),
      ),
    ).toBe(true)
  })

  test.each(requiredWorkspaces)(
    '$name has a package manifest, TypeScript project, entry point, and check scripts',
    async (workspace) => {
      for (const file of workspace.requiredFiles) {
        expect(await pathExists(workspace.path, file)).toBe(true)
      }

      expect(
        await pathExists(workspace.path, workspace.requiredEntryPoint),
      ).toBe(true)

      const packageJson = await readWorkspacePackageJson(workspace.path)

      expect(packageJson.name).toBe(workspace.name)
      assertWorkspaceScripts(packageJson, workspace.requiredScripts)

      if (workspace.ownerType === 'shared-package') {
        expect(packageJson.exports).toBeDefined()
      }
    },
  )
})
