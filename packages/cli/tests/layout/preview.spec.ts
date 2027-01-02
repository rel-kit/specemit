/**
 * Spec for `specemit preview` in the monorepo layout: one site shows docs,
 * Scalar and MCP from both packages, downloads and labels use the package
 * folders, and the MCP view has the install and `start` commands of the
 * repository's package manager and no build.
 */
import { expect, it, vi } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import { symlinkSync, rmSync } from 'node:fs'
import { fakeViewer } from '../support/fake-viewer'
import { snapshot, writeFiles } from '../support/harness'
import {
  generated,
  layoutConfig,
  mcpFolder,
  monorepo,
  sdkFolder,
  specemit,
} from '../support/monorepo'
import type { MonorepoParts } from '../support/monorepo.types'
import { absolutePaths, previewData } from '../support/preview-site'

vi.setConfig({ testTimeout: 300_000 })

/** MCP settings with a transport. */
const mcpWith = (transport: string) => ({
  mcp: { out: mcpFolder, packageName: '@acme/petstore-mcp', transport },
})

/**
 * Generate every view's target, then build the preview.
 * @param parts - Repository parts.
 * @param args - Arguments after `preview`.
 * @returns The views, the site and its data.
 */
const previewed = (parts: MonorepoParts, ...args: ReadonlyArray<string>) =>
  Effect.gen(function* () {
    const cwd = yield* monorepo(parts)
    yield* generated(cwd, 'sdk', 'docs', 'scalar', 'openapi', 'mcp')
    const run = yield* specemit(
      cwd,
      ['preview', ...args, '--build', 'site', '--json'],
      { json: true, viewer: yield* fakeViewer },
    )
    expect(run.code).toBe(0)
    const site = yield* snapshot(`${cwd}/site`)
    const text = { data: site['preview-data.json'] ?? '' }
    expect(absolutePaths(cwd, text)).toEqual([])
    return {
      views: JSON.parse(run.stdout).result.views,
      site,
      data: previewData(site),
    }
  })

it.effect('one site shows docs, Scalar and MCP of both packages', () =>
  Effect.gen(function* () {
    const { views, site, data } = yield* previewed({
      config: mcpWith('both'),
    })
    expect(views).toEqual(['Docs', 'API Reference', 'Scalar', 'MCP', 'OpenAPI'])
    expect(site).toHaveProperty('scalar/index.html')
    expect(site).toHaveProperty('downloads/mcp/src/index.ts')
    expect(site).toHaveProperty('downloads/openapi/openapi.json')
    expect(data.docs?.pages.map(({ file }) => file)).toContain(
      'references/docs/reference/index.mdx',
    )
    expect(data.mcp?.tools?.length).toBeGreaterThan(0)
    expect(data.mcp?.projectPath).toBe(`./${mcpFolder}`)
    expect(data.mcp?.commands).toMatchObject({
      install: 'bun install',
      build: null,
      start: `cd ./${mcpFolder}\nbun run start`,
    })
  }),
)

it.effect.each([
  ['bun@1.5.0', `bun run --silent --cwd=./${mcpFolder} start:stdio`, 'bunx'],
  ['npm@11.0.0', `npm --prefix ./${mcpFolder} run --silent start:stdio`, 'npx'],
  ['yarn@1.22.22', `yarn --silent --cwd ./${mcpFolder} run start:stdio`, 'npx'],
  ['yarn@4.5.0', `yarn --cwd ./${mcpFolder} run start:stdio`, 'npx'],
  ['pnpm@11.9.0', `pnpm --dir ./${mcpFolder} --silent run start:stdio`, 'npx'],
] as const)(
  'commands over stdio with %s',
  ([packageManager, command, runner]) =>
    Effect.gen(function* () {
      const { data } = yield* previewed({
        packageManager,
        config: mcpWith('stdio'),
        files: { 'pnpm-workspace.yaml': "packages:\n  - 'apps/*'\n" },
      })
      const name = packageManager.split('@')[0] ?? ''
      expect(data.mcp?.commands).toMatchObject({
        install: `${name} install`,
        build: null,
        start: null,
        inspect: `${runner} @modelcontextprotocol/inspector -- ${command}`,
      })
      const config = JSON.parse(data.mcp?.clientConfig ?? '{}')
      const [server] = Object.values<{ command: string; args: string[] }>(
        config.mcpServers,
      )
      expect([server?.command, ...(server?.args ?? [])].join(' ')).toBe(command)
    }),
)

it.effect('the MCP package can be previewed by its own folder', () =>
  Effect.gen(function* () {
    const { views, data } = yield* previewed({}, mcpFolder)
    expect(views).toEqual(['MCP'])
    expect(data.mcp?.projectPath).toBe(`./${mcpFolder}`)
  }),
)

it.effect(
  'the configured MCP package stays out of another folder’s preview',
  () =>
    Effect.gen(function* () {
      const cwd = yield* monorepo()
      yield* generated(cwd, 'sdk', 'docs', 'mcp')
      expect(
        (yield* specemit(cwd, ['docs', '-o', 'packages/other'])).code,
      ).toBe(0)
      const run = yield* specemit(
        cwd,
        ['preview', 'packages/other', '--build', 'site', '--json'],
        { json: true, viewer: yield* fakeViewer },
      )
      expect(JSON.parse(run.stdout).result.views).toEqual([
        'Docs',
        'API Reference',
      ])
    }),
)

it.effect('neither package can be the build folder or link elsewhere', () =>
  Effect.gen(function* () {
    const cwd = yield* monorepo({ config: { input: layoutConfig.input ?? '' } })
    yield* generated(cwd, 'sdk', 'docs', 'mcp')
    const viewer = yield* fakeViewer
    for (const folder of [`${sdkFolder}/site`, `${mcpFolder}/site`]) {
      const run = yield* specemit(cwd, ['preview', '--build', folder], {
        viewer,
      })
      expect(run.code).toBe(2)
      expect(run.stderr).toContain('belongs to the project')
    }
    yield* writeFiles(cwd, { 'secret.txt': 'secret' })
    rmSync(`${cwd}/${mcpFolder}/README.md`)
    symlinkSync(`${cwd}/secret.txt`, `${cwd}/${mcpFolder}/README.md`)
    const run = yield* specemit(cwd, ['preview', '--build', 'site'], { viewer })
    expect(run.code).toBe(2)
    expect(run.stderr).toContain(`outside ./${mcpFolder}`)
  }),
)
