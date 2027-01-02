/**
 * Spec for the suggested package folders and names (monorepo-setup, "Proposed
 * package name" and "Suggested package folders"). `commands/sdk.spec.ts` pins the
 * default name `generate` and `sdk` use, which is a different rule.
 */
import { expect, it } from '@effect/vitest'
import {
  folderNameFromTitle,
  proposePackageName,
  suggestFolders,
} from '../../src/services/workspace.names'
import type { WorkspaceInfo } from '../../src/services/workspace.types'
import { workspaceWith } from '../support/workspace-info'

/** Titles with the folder name they give. */
const titles: ReadonlyArray<readonly [string | undefined, string]> = [
  ['Swagger Petstore - OpenAPI 3.0', 'petstore'],
  ['Billing API v2.1', 'billing-api'],
  ['Acme Orders (Postman Collection)', 'acme-orders'],
  ['Orders OpenAPI 3', 'orders'],
  ['Area 51', 'area-51'],
  ['Petstore 1.0.0-rc.1', 'petstore'],
  ['Petstore v1.0.0-beta', 'petstore'],
  ['Petstore 3.0.x', 'petstore'],
  ['Orders v2.x', 'orders'],
  ['Orders 2.x', 'orders'],
  ['Orders OpenAPI 3.1.x', 'orders'],
  ['v2-orders', 'orders'],
  ['Café Münster', 'cafe-munster'],
  ['Collections', 'collections'],
  ['Swagger OpenAPI 3.1.0', 'api'],
  ['v2', 'api'],
  ['واجهة', 'api'],
  ['', 'api'],
  [undefined, 'api'],
]

for (const [title, expected] of titles)
  it(`names the folder ${expected} for ${JSON.stringify(title)}`, () => {
    expect(folderNameFromTitle(title)).toBe(expected)
  })

it('limits long titles without a trailing hyphen', () => {
  const name = folderNameFromTitle('long title '.repeat(20))
  expect(name.length).toBeLessThanOrEqual(60)
  expect(name).toMatch(/^[a-z].*[a-z]$/)
})

it('suggests folders where the repository keeps its packages', () => {
  const info = workspaceWith({ packagesFolder: 'libs' })
  expect(suggestFolders(info, 'Petstore')).toEqual({
    sdk: './libs/petstore',
    mcp: './libs/mcp',
  })
})

/** Workspaces and folders with the package name they give. */
const names: ReadonlyArray<readonly [string, WorkspaceInfo, string, string]> = [
  [
    'a scoped root',
    workspaceWith({ rootName: '@specemit/root', members: ['@other/a'] }),
    './packages/petstore',
    '@specemit/petstore',
  ],
  [
    'an unscoped root with scoped members',
    workspaceWith({ rootName: 'acme', members: ['@b/x', '@a/y', '@a/z', 'w'] }),
    './packages/petstore',
    '@a/petstore',
  ],
  [
    'no scope at all',
    workspaceWith({ rootName: 'acme', members: ['docs'] }),
    './packages/billing',
    '@acme/billing',
  ],
  [
    'no root name',
    workspaceWith({ rootFolder: 'Acme Shop', members: ['docs'] }),
    './packages/billing',
    '@acme-shop/billing',
  ],
  [
    'a root folder without usable characters',
    workspaceWith({ rootFolder: '店' }),
    './packages/billing',
    '@workspace/billing',
  ],
  [
    'the MCP folder',
    workspaceWith({ rootName: '@specemit/root' }),
    './packages/mcp',
    '@specemit/mcp',
  ],
  [
    'a folder the user changed',
    workspaceWith({ rootName: '@specemit/root' }),
    'libs/clients/Pet Store/',
    '@specemit/pet-store',
  ],
]

/** Folders whose last part needs cleaning, with the package name they give. */
const folders: ReadonlyArray<readonly [string, string]> = [
  ['./packages/店', '@acme/api'],
  ['./packages/!!!', '@acme/api'],
  ['./packages/foo/..', '@acme/api'],
  ['./packages/@scope', '@acme/scope'],
  ['./packages/.sdk', '@acme/sdk'],
  ['./packages/pet~store', '@acme/pet-store'],
  ['./packages/_sdk', '@acme/_sdk'],
]

for (const [folder, expected] of folders)
  it(`proposes the valid name ${expected} for the folder ${folder}`, () => {
    expect(
      proposePackageName(workspaceWith({ rootName: 'acme' }), folder),
    ).toBe(expected)
  })

for (const [title, workspace, folder, expected] of names)
  it(`proposes ${expected} for ${title}`, () => {
    expect(proposePackageName(workspace, folder)).toBe(expected)
  })
