/**
 * Spec for tools that differ from the SDK (monorepo-layout, "Operation that
 * differs"). In the fixture `reports` has a credential in a parameter, `files` a
 * multipart upload, which tools take only as base64, and `stock` an operation the
 * tools rename. `scans` has a raw upload, which the SDK takes as base64 too, and
 * `orders` a deprecated and an unsupported operation, which are not tools; neither
 * may count. The package and the standalone project are both started and must
 * behave the same.
 */
import { expect, it, vi } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import { generateFixture, verifyFixture } from '../generation/harness'
import { localApi, talk } from './processes'
import { generatePackages, packageOptions, writeWorkspace } from './workspace'
import type { ToolCall } from './workspace.types'

/** These specs start real processes, so the limit is explicit: 120 s per test. */
vi.setConfig({ testTimeout: 120_000 })

/** Contract with one resource per kind of difference. */
const fixture = 'tools-differ-from-sdk.json'

/** One call of every tool. */
const calls: readonly ToolCall[] = [
  { name: 'listOrders', arguments: { page: 2 } },
  { name: 'createOrder', arguments: { body: { id: 7 } } },
  {
    name: 'uploadFile',
    arguments: {
      body: {
        file: {
          base64: 'aGVsbG8=',
          filename: 'a.txt',
          contentType: 'text/plain',
        },
        label: 'first',
      },
    },
  },
  {
    name: 'uploadScan',
    arguments: { body: { base64: 'aGVsbG8=' } },
  },
  { name: 'getReport', arguments: { year: 2026 } },
  { name: 'getReport2', arguments: {} },
]

it.effect('generates only the resources that differ', () =>
  Effect.gen(function* () {
    const { files } = yield* generateFixture(fixture, packageOptions('bun'))
    const own = files
      .map(({ path }) => path)
      .filter((path) => path.startsWith('src/resources/'))
      .map((path) => path.split('/')[2])
    expect([...new Set(own)].sort()).toEqual(['files', 'reports', 'stock'])
    expect(files.some(({ path }) => path.startsWith('src/core/'))).toBe(false)
    const readme = files.find(({ path }) => path === 'README.md')?.content
    expect(readme).toMatch(/`src\/resources\/` holds .*`files\/files`/)
  }),
)

it.effect('leaves descriptions that look like imports as written', () =>
  Effect.gen(function* () {
    const { files } = yield* generateFixture(fixture, packageOptions('bun'))
    const described = files.filter(({ content }) =>
      content.includes("Reads rows from './config' and import '../x'."),
    )
    expect(described.map(({ path }) => path).sort()).toEqual([
      'src/tools/orders/orders.tools.ts',
      'src/tools/reports/reports.tools.ts',
    ])
    expect(files.some(({ content }) => /@acme\/.*config/.test(content))).toBe(
      false,
    )
  }),
)

it.effect('type-checks beside the SDK package', () =>
  verifyFixture(fixture, packageOptions('bun')),
)

it.live(
  'has the same tools, requests and results as the standalone project',
  () =>
    Effect.gen(function* () {
      const workspace = yield* writeWorkspace(
        yield* generatePackages(fixture, 'bun'),
      )
      const api = yield* localApi((request) =>
        request === 'GET /orders' ? [{ id: 1 }] : { id: 7, sku: 'a' },
      )
      /**
       * Start a server and make every call.
       * @param folder - Folder of the package.
       * @returns The tool list and results, and the requests the API received meanwhile.
       */
      const observe = (folder: string) =>
        Effect.gen(function* () {
          const environment = {
            SPECEMIT_API_BASE_URL: api.url,
            SPECEMIT_REPORTKEY_KEY: 'secret',
          }
          api.received.length = 0
          const [list, ...results] = yield* talk(
            'bun run src/index.ts',
            folder,
            environment,
            calls,
          )
          return { list, results, requests: [...api.received] }
        })
      const standalone = yield* observe(workspace.standalone)
      const inPackage = yield* observe(workspace.mcp)
      expect(standalone.results).toHaveLength(calls.length)
      for (const result of standalone.results)
        expect(result).not.toHaveProperty('isError')
      expect(standalone.requests).toHaveLength(calls.length)
      expect(standalone.requests[4]?.credential).toBe('secret')
      expect(inPackage).toEqual(standalone)
    }).pipe(Effect.scoped),
)
