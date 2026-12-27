import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import path from 'node:path'
import { createHash } from 'node:crypto'
import * as BunRuntime from '@effect/platform-bun/BunRuntime'
import * as Effect from 'effect/Effect'
import { resolveDependencyRoot } from '../packages/sdk-generator-shared/src/dependencies.node'
import { artifactDependencyVersions } from '../packages/sdk-generator-shared/src/generator/artifact-workflows/manifest'

/**
 * Audit actual importing owners; no dependency is inferred from root hoisting.
 * @returns A lazy Effect yielding the declared result, with failures and required services retained in its type.
 */

const main = Effect.gen(function* () {
  const root = path.resolve(import.meta.dirname, '..')
  const owners = yield* Effect.tryPromise(async () => {
    /**
     * Names for sdk generation.
     */
    const names = (await readdir(path.join(root, 'packages'))).filter((name) =>
      name.startsWith('sdk-generator'),
    )
    return Promise.all(
      names.map(async (name) => ({
        name,
        manifest: JSON.parse(
          await readFile(
            path.join(root, 'packages', name, 'package.json'),
            'utf8',
          ),
        ),
      })),
    )
  })
  yield* Effect.forEach(
    Object.entries({
      ...artifactDependencyVersions,
      '@modelcontextprotocol/client': '2.0.0',
      '@effect/vitest': '4.0.1',
      vitest: '5.0.3',
    }),
    ([name, version]) =>
      Effect.tryPromise(async () => {
        /**
         * Importing for sdk generation.
         */
        const importing = owners.filter(
          (owner) =>
            owner.manifest.dependencies?.[name] ||
            owner.manifest.devDependencies?.[name],
        )
        assert(importing.length, `Missing owner for ${name}`)
        for (const owner of importing) {
          const declaration =
            owner.manifest.dependencies?.[name] ??
            owner.manifest.devDependencies[name]
          assert(
            [version, `^${version}`].includes(declaration),
            `${owner.name}: ${name} declaration differs`,
          )
          const directory = resolveDependencyRoot(
            name,
            new URL(`../packages/${owner.name}/src/index.ts`, import.meta.url)
              .href,
          )
          const installed = JSON.parse(
            await readFile(path.join(directory, 'package.json'), 'utf8'),
          )
          assert.equal(
            installed.version,
            version,
            `Installed ${owner.name}/${name} differs`,
          )
          assert(
            [
              'MIT',
              'Apache-2.0',
              'BSD-2-Clause',
              'BSD-3-Clause',
              'ISC',
              '(MIT OR Apache-2.0)',
            ].includes(installed.license),
            `Review license for ${name}: ${installed.license}`,
          )
        }
      }),
    { concurrency: 4, discard: true },
  )
  const provenance = yield* Effect.tryPromise(
    async () =>
      JSON.parse(
        await readFile(
          path.join(
            root,
            'packages/sdk-generator/fixtures/artifact-workflows/provenance.json',
          ),
          'utf8',
        ),
      ) as {
        /**
         * Files retained by the sdk generation contract.
         */
        files: {
          /**
           * Path retained by the sdk generation contract.
           */
          path: string

          /**
           * Sha256 retained by the sdk generation contract.
           */
          sha256: string

          /**
           * Source retained by the sdk generation contract.
           */
          source: string

          /**
           * Workspace retained by the sdk generation contract.
           */
          workspace?: string
        }[]
      },
  )
  yield* Effect.forEach(
    provenance.files,
    (entry) =>
      Effect.tryPromise(async () => {
        assert(
          entry.source.length > 0 &&
            !entry.path.startsWith('/') &&
            !entry.path.split('/').includes('..'),
        )
        const owner = entry.workspace ?? 'sdk-generator'
        assert(owners.some((candidate) => candidate.name === owner))
        const content = await readFile(
          path.join(root, 'packages', owner, entry.path),
        )
        assert.equal(
          createHash('sha256').update(content).digest('hex'),
          entry.sha256,
          `${entry.path} provenance changed`,
        )
      }),
    { concurrency: 4, discard: true },
  )
  yield* Effect.logInfo(
    'Owner declarations, dependency pins, licenses and fixture provenance passed',
  )
})

BunRuntime.runMain(main)
