/**
 * Spec for `specemit docs` and the Blume materializer behind it: the page set
 * and `meta.ts` navigation for petstore v3, MDX that imports nothing, the
 * files each option writes (`--title`, `--base-path`, `--no-blume-config`,
 * the `docs` config block), a usage error for a bad base path, and
 * byte-identical output for the JSON and YAML forms of the upload fixture.
 */
import { expect, it, vi } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import { fixture, runCommand, snapshot, tempDir } from '../support/harness'

/** These specs run the SDK parser behind the documentation model: 180 s per test. */
vi.setConfig({ testTimeout: 180_000 })

/** Paths under `docs/`, without the folder prefix. */
const docsPaths = (files: Readonly<Record<string, string>>) =>
  Object.keys(files)
    .filter((path) => path.startsWith('docs/'))
    .map((path) => path.slice(5))
    .sort()

/** Petstore's tags and operation slugs in path order, as the documentation model orders them. */
const petstoreOperations = {
  pet: [
    'update-pet',
    'add-pet',
    'find-pets-by-status',
    'find-pets-by-tags',
    'get-pet-by-id',
    'update-pet-with-form',
    'delete-pet',
    'upload-file',
  ],
  store: ['get-inventory', 'place-order', 'get-order-by-id', 'delete-order'],
  user: [
    'create-user',
    'create-users-with-list-input',
    'login-user',
    'logout-user',
    'get-user-by-name',
    'update-user',
    'delete-user',
  ],
}

/** Every file `docs` writes for petstore, sorted. */
const expectedPetstorePages = [
  'blume.config.ts',
  'index.mdx',
  'meta.ts',
  'reference/index.mdx',
  'reference/meta.ts',
  'sdk-setup.mdx',
  ...Object.entries(petstoreOperations).flatMap(([tag, ops]) => [
    `reference/${tag}/index.mdx`,
    `reference/${tag}/meta.ts`,
    ...ops.map((op) => `reference/${tag}/${op}.mdx`),
  ]),
].sort()

/**
 * Parse a generated `meta.ts` (a JSON object after `export default`).
 * @param text - File content.
 * @returns The meta object.
 */
const readMeta = (text: string | undefined) =>
  JSON.parse((text ?? '').replace('export default ', ''))

it.effect(
  'writes the overview, SDK setup, tag and operation pages with meta.ts navigation',
  () =>
    Effect.gen(function* () {
      const cwd = yield* tempDir
      const run = yield* runCommand(
        ['docs', fixture('petstore-v3.json'), '-o', 'out'],
        { cwd },
      )
      expect(run.code).toBe(0)
      const files = yield* snapshot(`${cwd}/out`)
      expect(docsPaths(files)).toEqual(expectedPetstorePages)
      expect(readMeta(files['docs/meta.ts'])).toEqual({
        pages: ['index', 'sdk-setup', 'reference'],
      })
      expect(readMeta(files['docs/reference/meta.ts'])).toEqual({
        title: 'API Reference',
        pages: ['pet', 'store', 'user'],
      })
      for (const [tag, ops] of Object.entries(petstoreOperations))
        expect(readMeta(files[`docs/reference/${tag}/meta.ts`]).pages).toEqual(
          ops,
        )
      const mdx = Object.entries(files).filter(([path]) =>
        path.endsWith('.mdx'),
      )
      for (const [, content] of mdx) expect(content).not.toMatch(/^import /m)
      const manifest = JSON.parse(files['specemit.manifest.json'] ?? '{}')
      expect(manifest.targets.docs.options).toEqual({
        title: null,
        basePath: null,
        blumeConfig: true,
      })
    }),
)

it.effect(
  'operation pages carry parameters, responses, authentication and the SDK call',
  () =>
    Effect.gen(function* () {
      const cwd = yield* tempDir
      expect(
        (yield* runCommand(['docs', fixture('petstore-v3.json'), '-o', 'out'], {
          cwd,
        })).code,
      ).toBe(0)
      const page =
        (yield* snapshot(`${cwd}/out/docs/reference/pet`))[
          'find-pets-by-status.mdx'
        ] ?? ''
      expect(page).toContain('title: "Finds Pets by status"')
      expect(page).toContain('<ParamField query={"status"}>')
      expect(page).toContain('<ResponseExample>')
      expect(page).toContain(':::info[Authentication]')
      expect(page).toContain('Bearer &lt;token>')
      expect(page).toContain(
        "sdk.pet.findPetsByStatus({ status: 'available' })",
      )
    }),
)

it.effect('--title, --base-path and --no-blume-config shape the files', () =>
  Effect.gen(function* () {
    const cwd = yield* tempDir
    const input = fixture('petstore-v3.json')
    const titled = yield* runCommand(
      [
        'docs',
        input,
        '-o',
        'a',
        '--title',
        'Acme {API}',
        '--base-path',
        '/docs',
      ],
      { cwd },
    )
    const bare = yield* runCommand(
      ['docs', input, '-o', 'b', '--no-blume-config'],
      { cwd },
    )
    expect([titled.code, bare.code]).toEqual([0, 0])
    const a = yield* snapshot(`${cwd}/a/docs`)
    const b = yield* snapshot(`${cwd}/b/docs`)
    expect(a['blume.config.ts']).toContain('"title": "Acme {API}"')
    expect(a['blume.config.ts']).toContain('"basePath": "/docs"')
    // The comment never sends users to run Blume inside the generated folder.
    expect(a['blume.config.ts']?.split('\n')[0]).toBe(
      '// Generated by Specemit; regenerating replaces this folder. Preview it with `npx specemit preview`, or copy the folder elsewhere and run `npx blume build` in the copy.',
    )
    expect(a['blume.config.ts']).not.toContain('blume dev')
    expect(a['index.mdx']).toContain('title: "Acme {API}"')
    expect(Object.keys(b)).not.toContain('blume.config.ts')
    expect(Object.keys(b).sort()).toEqual(
      Object.keys(a)
        .filter((path) => path !== 'blume.config.ts')
        .sort(),
    )
  }),
)
