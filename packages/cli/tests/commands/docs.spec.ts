/**
 * Spec for `specemit docs`: the page set and `meta.json` navigation for
 * petstore v3, what an operation page and the overview carry, the title from
 * the flag and the config block, and rejected options of older versions.
 */
import { expect, it, vi } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import {
  fixture,
  runCommand,
  snapshot,
  tempDir,
  writeFiles,
} from '../support/harness'

/** These specs run the SDK parser behind the documentation model: 180 s per test. */
vi.setConfig({ testTimeout: 180_000 })

/** Petstore's tags and operation slugs in sidebar order. */
const petstoreOperations = {
  pet: [
    'add-pet',
    'delete-pet',
    'find-pets-by-status',
    'find-pets-by-tags',
    'get-pet-by-id',
    'update-pet-with-form',
    'update-pet',
    'upload-file',
  ],
  store: ['delete-order', 'get-inventory', 'get-order-by-id', 'place-order'],
  user: [
    'create-user',
    'create-users-with-list-input',
    'delete-user',
    'get-user-by-name',
    'login-user',
    'logout-user',
    'update-user',
  ],
}

/** Every file `docs` writes for petstore, sorted. */
const expectedPetstoreFiles = [
  'reference/index.mdx',
  'reference/meta.json',
  'reference/sdk-configuration.mdx',
  'reference/(api)/meta.json',
  ...Object.entries(petstoreOperations).flatMap(([tag, operations]) => [
    `reference/(api)/${tag}/meta.json`,
    ...operations.map((slug) => `reference/(api)/${tag}/${slug}.mdx`),
  ]),
].sort()

/**
 * Generate petstore's documentation.
 * @param flags - Extra arguments.
 * @returns Snapshot of the output folder.
 */
const petstoreDocs = (...flags: ReadonlyArray<string>) =>
  Effect.gen(function* () {
    const cwd = yield* tempDir
    const run = yield* runCommand(
      ['docs', fixture('petstore-v3.json'), '-o', 'out', ...flags],
      { cwd },
    )
    expect(run.code).toBe(0)
    return yield* snapshot(`${cwd}/out`)
  })

it.effect('writes the overview, SDK and operation pages with navigation', () =>
  Effect.gen(function* () {
    const files = yield* petstoreDocs()
    const paths = Object.keys(files)
      .filter((path) => path.startsWith('docs/'))
      .map((path) => path.slice('docs/'.length))
    expect(paths.sort()).toEqual(expectedPetstoreFiles)
    const pagesOf = (folder: string) =>
      JSON.parse(files[`docs/reference/${folder}meta.json`] ?? '{}').pages
    expect(pagesOf('')).toEqual([
      'index',
      'sdk-configuration',
      '---API Reference---',
      '...(api)',
    ])
    expect(pagesOf('(api)/')).toEqual(['pet', 'store', 'user'])
    for (const [tag, operations] of Object.entries(petstoreOperations))
      expect(pagesOf(`(api)/${tag}/`)).toEqual(operations)
    const manifest = JSON.parse(files['specemit.manifest.json'] ?? '{}')
    expect(manifest.targets.docs.options).toEqual({ title: null })
  }),
)

it.effect('operation pages carry the SDK call, parameters and responses', () =>
  Effect.gen(function* () {
    const files = yield* petstoreDocs()
    const page = files['docs/reference/(api)/pet/find-pets-by-status.mdx'] ?? ''
    expect(page).toContain('title: Finds Pets by status')
    expect(page).toContain('sdk.pet.findPetsByStatus(')
    expect(page).toContain('| `status` | query |')
    // How to call the operation comes first, then its details.
    const order = [
      '## Endpoint',
      '## SDK Usage',
      '## Authentication',
      '## Parameters',
      '### Success responses',
      '### Error responses',
    ].map((heading) => page.indexOf(heading))
    expect(order).not.toContain(-1)
    expect(order).toEqual([...order].sort((a, b) => a - b))
  }),
)

it.effect(
  'the overview has the guide, its diagrams and no upload wording',
  () =>
    Effect.gen(function* () {
      const files = yield* petstoreDocs()
      const page = files['docs/reference/index.mdx'] ?? ''
      for (const section of [
        '## How generation works',
        '```mermaid',
        '## User Journey',
        '## Generated resources',
        '## SDK Request Configuration',
        '## Reference File Tree',
        '## What to read next',
      ])
        expect(page).toContain(section)
      expect(page).not.toMatch(/upload OpenAPI|OpenAPI upload/i)
    }),
)

it.effect('the title comes from --title, then the docs config block', () =>
  Effect.gen(function* () {
    const cwd = yield* tempDir
    yield* writeFiles(cwd, {
      'specemit.config.json': JSON.stringify({
        input: fixture('petstore-v3.json'),
        out: 'gen',
        docs: { title: 'From config' },
      }),
    })
    const overview = Effect.fnUntraced(function* (
      ...flags: ReadonlyArray<string>
    ) {
      expect((yield* runCommand(['docs', ...flags], { cwd })).code).toBe(0)
      return (yield* snapshot(`${cwd}/gen/docs/reference`))['index.mdx']
    })
    expect(yield* overview()).toContain('# From config')
    expect(yield* overview('--title', 'From flag')).toContain('# From flag')
  }),
)

it.effect('options of the older Blume output are rejected by name', () =>
  Effect.gen(function* () {
    const cwd = yield* tempDir
    yield* writeFiles(cwd, {
      'specemit.config.json': JSON.stringify({
        input: fixture('petstore-v3.json'),
        docs: { basePath: '/docs' },
      }),
    })
    const run = yield* runCommand(['docs'], { cwd })
    expect(run.code).toBe(2)
    expect(run.stderr).toContain(
      '"docs.basePath": this option was removed; delete it',
    )
  }),
)
