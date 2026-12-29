/**
 * Spec for what the preview shows, through `specemit preview --build`: the
 * views for docs, docs plus Scalar, OpenAPI only and all targets (none for a
 * target the manifest does not list), the sidebar, MCP and Postman data, no
 * absolute path of this machine, and an output folder left untouched.
 */
import { expect, it, vi } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import { fakeViewer } from '../support/fake-viewer'
import { fixture, runCommand, snapshot, tempDir } from '../support/harness'
import { absolutePaths, mismatches, previewData } from '../support/preview-site'

/** These specs run real generators before previewing: 300 s per test. */
vi.setConfig({ testTimeout: 300_000 })

/**
 * Generate targets, then build the preview.
 * @param targets - Targets to generate.
 * @returns The project folder, view names, built site and its data.
 */
const buildPreview = (...targets: ReadonlyArray<string>) =>
  Effect.gen(function* () {
    const cwd = yield* tempDir
    const viewer = yield* fakeViewer
    const generated = yield* runCommand(
      [
        'generate',
        fixture('petstore-v3.json'),
        ...targets.flatMap((target) => ['-t', target]),
        '-o',
        'out',
      ],
      { cwd },
    )
    expect(generated.code).toBe(0)
    const before = yield* snapshot(`${cwd}/out`)
    // An absolute folder must still show as a project path on the pages.
    const run = yield* runCommand(
      ['preview', `${cwd}/out`, '--build', 'site', '--json'],
      { cwd, json: true, viewer },
    )
    expect(run.code).toBe(0)
    const after = yield* snapshot(`${cwd}/out`)
    expect(after).toEqual(before)
    expect(mismatches(after)).toEqual([])
    const site = yield* snapshot(`${cwd}/site`)
    const views: ReadonlyArray<string> = JSON.parse(run.stdout).result.views
    return { cwd, views, site, data: previewData(site) }
  })

it.effect('docs give the Docs and API Reference views and nothing else', () =>
  Effect.gen(function* () {
    const { views, site, data } = yield* buildPreview('docs')
    expect(views).toEqual(['Docs', 'API Reference'])
    expect(Object.keys(site).sort()).toEqual([
      'assets/app.js',
      'index.html',
      'preview-data.json',
      'preview-files.json',
    ])
    expect(Object.keys(data).sort()).toEqual([
      'docs',
      'operationCount',
      'title',
    ])
    expect(data.docs?.navigation.map(({ title }) => title)).toEqual([
      'Overview',
      'SDK Overview',
      'pet',
      'store',
      'user',
    ])
    expect(data.docs?.navigation[2]?.children?.[0]).toEqual({
      id: 'pet/add-pet',
      title: 'Add a new pet to the store',
    })
    const page = data.docs?.pages.find(({ id }) => id === 'pet/get-pet-by-id')
    expect(page?.operation).toEqual({
      operationId: 'getPetById',
      method: 'GET',
      path: '/pet/{petId}',
      tag: 'pet',
      statuses: ['200', '400', '404'],
    })
  }),
)

it.effect('Scalar is embedded without its developer tools', () =>
  Effect.gen(function* () {
    const { views, site, data } = yield* buildPreview('docs', 'scalar')
    expect(views).toEqual(['Docs', 'API Reference', 'Scalar'])
    expect(data.scalar).toBe('scalar/preview.html')
    expect(site).toHaveProperty(['scalar/preview.html'])
    expect(site).toHaveProperty(['scalar/openapi.json'])
    // The generated viewer keeps its own settings.
    expect(site['scalar/preview-viewer.js']).toContain(
      '"showDeveloperTools": "never"',
    )
    expect(site['scalar/preview-viewer.js']).toContain(
      '"agent": {\n    "disabled": true',
    )
    expect(site['scalar/viewer.js']).not.toContain('showDeveloperTools')
  }),
)

it.effect('an OpenAPI document alone is offered for download', () =>
  Effect.gen(function* () {
    const { views, site, data } = yield* buildPreview('openapi')
    expect(views).toEqual(['OpenAPI'])
    const [file] = data.openapi ?? []
    expect(site).toHaveProperty([file?.href ?? ''])
  }),
)

it.effect('all targets give every view, and no SDK view', () =>
  Effect.gen(function* () {
    const { cwd, views, site, data } = yield* buildPreview(
      'docs',
      'sdk',
      'scalar',
      'mcp',
      'postman',
    )
    expect(views).toEqual(['Docs', 'API Reference', 'Scalar', 'MCP', 'Postman'])
    expect(data.mcp).toMatchObject({
      name: 'swagger-petstore-openapi-3-0-mcp',
      transport: 'stdio',
      projectPath: './out/mcp',
    })
    expect(data.mcp?.tools).toContainEqual(
      expect.objectContaining({
        name: 'getPetById',
        method: 'GET',
        path: '/pet/{petId}',
      }),
    )
    expect(data.mcp?.environment).toContain('SPECEMIT_API_BASE_URL')
    expect(data.postman?.requests).toHaveLength(19)
    expect(site).toHaveProperty([data.postman?.file.href ?? ''])
    // Scalar's own pinned bundle contains sample paths.
    expect(absolutePaths(cwd, site)).toEqual(['scalar/scalar.js'])
    expect(site['scalar/scalar.js']).not.toContain(cwd)
  }),
)
