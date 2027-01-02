/**
 * Spec for package names that `package.json` cannot hold as configured: both
 * packages and every import use the normalized name, and a re-run changes
 * nothing. Also for a rename that the repository's root has to follow.
 */
import { expect, it, vi } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import { snapshot } from '../support/harness'
import {
  configure,
  generated,
  layoutConfig,
  mcpFolder,
  monorepo,
  readJson,
  sdkFolder,
  specemit,
} from '../support/monorepo'

vi.setConfig({ testTimeout: 120_000 })

it.effect.each([
  ['@Acme/Petstore', '@acme/petstore', 'My MCP', 'my-mcp'],
  ['My SDK', 'my-sdk', '@Acme/Tools', '@acme/tools'],
] as const)('%s becomes %s everywhere', ([sdk, sdkName, mcp, mcpName]) =>
  Effect.gen(function* () {
    const cwd = yield* monorepo({
      config: {
        sdk: { packageName: sdk },
        mcp: { out: mcpFolder, packageName: mcp },
      },
    })
    yield* generated(cwd, 'sdk', 'docs', 'mcp')
    expect((yield* readJson(cwd, `${sdkFolder}/package.json`)).name).toBe(
      sdkName,
    )
    const manifest = yield* readJson(cwd, `${mcpFolder}/package.json`)
    expect(manifest.name).toBe(mcpName)
    expect(manifest.dependencies[sdkName]).toBe('workspace:*')
    const text = Object.values(yield* snapshot(`${cwd}/packages`)).join('\n')
    expect(text).not.toContain(`'${sdk}`)
    expect((yield* generated(cwd, 'sdk', 'docs', 'mcp')).written).toBe(false)
  }),
)

it.effect('an MCP name with nothing usable stops the run', () =>
  Effect.gen(function* () {
    const cwd = yield* monorepo({
      config: { mcp: { out: mcpFolder, packageName: '!!' } },
    })
    const run = yield* specemit(cwd, ['generate', '-t', 'sdk', '-t', 'mcp'])
    expect(run.code).toBe(2)
    expect(run.stderr).toContain('"mcp.packageName"')
  }),
)

it.effect('a rename names the root package.json that has the old name', () =>
  Effect.gen(function* () {
    const cwd = yield* monorepo({
      files: {
        'package.json': {
          name: 'acme',
          packageManager: 'bun@1.5.0',
          workspaces: ['apps/*', 'packages/*'],
          devDependencies: { '@acme/petstore': 'workspace:*' },
        },
      },
    })
    yield* generated(cwd, 'sdk')
    const flags = yield* configure(cwd, {
      ...layoutConfig,
      sdk: { packageName: '@acme/pets' },
    })
    const run = yield* specemit(cwd, ['sdk', ...flags])
    expect(run.code).toBe(2)
    expect(run.stderr).toContain(`: package.json, ${sdkFolder}/package.json`)
  }),
)
