/**
 * Spec for `PreviewSite.compose` through `specemit preview --build` with a fake
 * Blume: the views and pages composed into `.specemit/preview/` for docs only,
 * docs plus Scalar, and all five targets (no view for a target the manifest
 * does not list), the MCP tools table and Postman summary, each view's
 * subtitle naming what it shows once, no absolute machine path in any page
 * (the output folder is passed as an absolute path), and that every file the
 * manifest lists still matches its hash after the preview ran.
 */
import { expect, it, vi } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import { installFakeBlume } from '../support/fake-blume'
import { fixture, runCommand, snapshot, tempDir } from '../support/harness'
import { absolutePaths, mismatches, subtitle } from '../support/preview-site'
import { realSpawner } from '../support/spawner'

/** These specs run real generators before previewing: 300 s per test. */
vi.setConfig({ testTimeout: 300_000 })

const petstore = fixture('petstore-v3.json')

/**
 * Generate targets, then compose and build the preview with the fake engine.
 * @param targets - Targets to generate.
 * @returns The preview folder snapshot, its config text and the output folder before and after.
 */
const generateAndPreview = (targets: ReadonlyArray<string>) =>
  Effect.gen(function* () {
    const cwd = yield* tempDir
    yield* installFakeBlume(cwd)
    const generated = yield* runCommand(
      ['generate', petstore, ...targets.flatMap((t) => ['-t', t]), '-o', 'out'],
      { cwd },
    )
    expect(generated.code).toBe(0)
    const before = yield* snapshot(`${cwd}/out`)
    const run = yield* runCommand(
      ['preview', `${cwd}/out`, '--build', 'site', '--json'],
      { cwd, json: true, spawner: realSpawner },
    )
    expect(run.code).toBe(0)
    const site = yield* snapshot(`${cwd}/.specemit/preview/content`)
    return { cwd, run, site, before, after: yield* snapshot(`${cwd}/out`) }
  })

/** The petstore fixture's API title. */
const api = 'Swagger Petstore - OpenAPI 3.0'

it.effect(
  'docs only gives the Docs and API Reference views and nothing else',
  () =>
    Effect.gen(function* () {
      const { run, site, before, after } = yield* generateAndPreview(['docs'])
      expect(JSON.parse(run.stdout).result.views).toEqual([
        'Docs',
        'API Reference',
      ])
      expect(Object.keys(site)).toContain('reference/pet/add-pet.mdx')
      expect(
        Object.keys(site).filter((p) => /^(sdk|scalar|mcp|postman)\//.test(p)),
      ).toEqual([])
      expect(after).toEqual(before)
      expect(mismatches(after)).toEqual([])
    }),
)

it.effect(
  'docs plus Scalar adds the Scalar view with the bundle as static files',
  () =>
    Effect.gen(function* () {
      const { cwd, run, site, after } = yield* generateAndPreview([
        'docs',
        'scalar',
      ])
      expect(JSON.parse(run.stdout).result.views).toEqual([
        'Docs',
        'API Reference',
        'Scalar',
      ])
      expect(site['scalar/index.mdx']).toContain('mode: "frame"')
      expect(site['scalar/index.mdx']).toContain('/assets/scalar/preview.html')
      const assets = yield* snapshot(
        `${cwd}/.specemit/preview/public/assets/scalar`,
      )
      expect(Object.keys(assets)).toEqual(
        expect.arrayContaining([
          'index.html',
          'viewer.js',
          'openapi.json',
          'preview.html',
        ]),
      )
      // The preview's viewer hides Scalar's developer toolbar, Ask AI and Generate MCP; the generated viewer is unchanged.
      expect(assets['preview-viewer.js']).toContain(
        '"showDeveloperTools": "never"',
      )
      expect(assets['preview-viewer.js']).toContain(
        '"agent": {\n    "disabled": true',
      )
      expect(assets['viewer.js']).not.toContain('showDeveloperTools')
      expect(
        Object.keys(site).filter((p) => /^(sdk|mcp|postman)\//.test(p)),
      ).toEqual([])
      expect(mismatches(after)).toEqual([])
    }),
)

it.effect(
  'all five targets give every view, the MCP tools and the Postman summary',
  () =>
    Effect.gen(function* () {
      const { cwd, run, site, before, after } = yield* generateAndPreview([
        'docs',
        'sdk',
        'scalar',
        'mcp',
        'postman',
      ])
      expect(JSON.parse(run.stdout).result.views).toEqual([
        'Docs',
        'SDK',
        'API Reference',
        'Scalar',
        'MCP',
        'Postman',
      ])
      expect(site['sdk/index.mdx']).toContain('npm install ./out/sdk')
      expect(absolutePaths(cwd, site)).toEqual([])
      expect(
        ['sdk', 'scalar', 'mcp', 'postman'].map((v) =>
          subtitle(site[`${v}/index.mdx`]),
        ),
      ).toEqual([
        `description: "TypeScript SDK swagger-petstore-openapi-3-0-sdk, generated from ${api}."`,
        `description: "Offline Scalar API reference, generated from ${api}."`,
        `description: "MCP server generated-api-mcp, generated from ${api}."`,
        `description: "Postman collection and OpenAPI document, generated from ${api}."`,
      ])
      expect(site['sdk/index.mdx']).toContain(
        '<AccordionItem title={"client.ts"}>',
      )
      expect(site['mcp/index.mdx']).toContain(
        '| `getPetById` | `GET` | `/pet/{petId}` | Find pet by ID |',
      )
      expect(site['mcp/index.mdx']).toContain('`SPECEMIT_API_BASE_URL`')
      expect(site['postman/index.mdx']).toContain('19 requests in 3 folders')
      const config =
        (yield* snapshot(`${cwd}/.specemit/preview`))['blume.config.ts'] ?? ''
      expect(config).toContain('"feedback": false')
      expect(config).toContain('"openInChat": false')
      expect((yield* snapshot(`${cwd}/site`))['index.html']).toContain(
        'fake blume',
      )
      expect(after).toEqual(before)
      expect(mismatches(after)).toEqual([])
    }),
)
