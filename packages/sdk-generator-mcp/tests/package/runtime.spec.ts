/**
 * Spec that runs the generated packages (monorepo-layout, "MCP package runs
 * without a build" and "App import"): a tool call over stdio, the port from
 * `.env` with Bun and with Node, and an app bundled against the SDK package.
 */
import { writeFileSync } from 'node:fs'
import path from 'node:path'
import { expect, it, vi } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import type { ArtifactFile } from '@specemit/sdk-generator-shared/generator/artifact-workflows/types'
import { freePort, health, localApi, run, talk } from './processes'
import { generatePackages, petstore, writeWorkspace } from './workspace'

/** These specs start real processes, so the limit is explicit: 120 s per test. */
vi.setConfig({ testTimeout: 120_000 })

/**
 * Read a script of a generated package.
 * @param files - Files of the package.
 * @param name - Script name.
 * @returns The script's command.
 */
const script = (files: readonly ArtifactFile[], name: string): string =>
  JSON.parse(files.find((file) => file.path === 'package.json')?.content ?? '')
    .scripts[name]

it.live.each(['bun', 'npm'] as const)(
  'calls the API through the SDK package in a %s repository',
  (packageManager) =>
    Effect.gen(function* () {
      const packages = yield* generatePackages(petstore, packageManager)
      const workspace = yield* writeWorkspace(packages)
      const api = yield* localApi(() => ({ available: 3 }))
      const [tools, result] = yield* talk(
        script(packages.mcp, 'start:stdio'),
        workspace.mcp,
        { SPECEMIT_API_BASE_URL: api.url },
        [{ name: 'getInventory', arguments: {} }],
      )
      expect(tools).toHaveProperty('tools.length', 19)
      expect(result).toMatchObject({
        structuredContent: { data: { available: 3 } },
      })
      expect(api.received).toMatchObject([
        { method: 'GET', url: '/store/inventory' },
      ])
    }).pipe(Effect.scoped),
)

it.live.each(['bun', 'npm'] as const)(
  'listens on the port in .env in a %s repository',
  (packageManager) =>
    Effect.gen(function* () {
      const packages = yield* generatePackages(petstore, packageManager)
      const workspace = yield* writeWorkspace(packages)
      const port = yield* freePort
      writeFileSync(
        path.join(workspace.mcp, '.env'),
        `SPECEMIT_MCP_PORT=${port}\n`,
      )
      const reply = yield* health(
        script(packages.mcp, 'start'),
        workspace.mcp,
        port,
      )
      expect(JSON.parse(reply)).toEqual({ status: 'ok' })
    }).pipe(Effect.scoped),
)

it.live('bundles an app against the SDK package', () =>
  Effect.gen(function* () {
    const packages = yield* generatePackages(petstore, 'bun')
    const workspace = yield* writeWorkspace(packages)
    const api = yield* localApi(() => ({ available: 7 }))
    // The MCP package's folder already has the SDK linked.
    writeFileSync(
      path.join(workspace.mcp, 'app.ts'),
      `import { SdkClient } from '@acme/petstore'
const sdk = new SdkClient({ baseUrl: '${api.url}' })
console.log(JSON.stringify(await sdk.store.getInventory()))
`,
    )
    const bundle = ['build', 'app.ts', '--target=node', '--outfile=app.mjs']
    yield* run('bun', bundle, workspace.mcp)
    const output = yield* run('node', ['app.mjs'], workspace.mcp)
    expect(JSON.parse(output)).toEqual({ available: 7 })
  }).pipe(Effect.scoped),
)
