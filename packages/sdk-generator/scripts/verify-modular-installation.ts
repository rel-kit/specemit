import assert from 'node:assert/strict'
import path from 'node:path'
import * as BunRuntime from '@effect/platform-bun/BunRuntime'
import * as BunFileSystem from '@effect/platform-bun/BunFileSystem'
import * as BunPath from '@effect/platform-bun/BunPath'
import * as BunChildProcessSpawner from '@effect/platform-bun/BunChildProcessSpawner'
import * as Effect from 'effect/Effect'
import * as FileSystem from 'effect/FileSystem'
import * as Layer from 'effect/Layer'
import type * as PlatformError from 'effect/PlatformError'
import * as Ref from 'effect/Ref'
import * as Stream from 'effect/Stream'
import * as ChildProcess from 'effect/process/ChildProcess'
import { ChildProcessSpawner } from 'effect/process/ChildProcessSpawner'
import { observeOperation } from '@specemit/sdk-generator-shared/observability'

/** Capabilities are composed once and scoped to this executable's verification run. */
const platform = Layer.mergeAll(BunFileSystem.layer, BunPath.layer)

/**
 * Execute a trusted fixture command and finalize its process tree before returning.
 * @param command - Fixed verification command and arguments.
 * @param cwd - Owned fixture workspace.
 * @returns Lazy completion or a diagnostic defect on nonzero exit; requires the process service.
 */
const run = Effect.fn('verification.modular.command')(
  (command: readonly string[], cwd: string) =>
    Effect.scoped(
      Effect.gen(function* () {
        const spawner = yield* ChildProcessSpawner
        const child = yield* spawner.spawn(
          ChildProcess.make(command[0]!, command.slice(1), {
            cwd,
            env: {
              PATH: process.env.PATH ?? '',
              HOME: process.env.HOME ?? '',
              LANG: 'C.UTF-8',
            },
            extendEnv: false,
            stdin: 'ignore',
            stdout: 'pipe',
            stderr: 'pipe',
          }),
        )
        const [code, stdout, stderr] = yield* Effect.all(
          [
            child.exitCode,
            Stream.mkString(Stream.decodeText(child.stdout)),
            Stream.mkString(Stream.decodeText(child.stderr)),
          ],
          { concurrency: 3 },
        )
        assert.equal(
          Number(code),
          0,
          `${command.join(' ')}\n${stdout}\n${stderr}`,
        )
      }),
    ).pipe(Effect.timeout('3 minutes')),
  (program) => observeOperation('verification.modular.command', program),
)

/**
 * Copy one authored source tree with cancellation checkpoints between filesystem operations.
 * @param source - First-party source path, excluding tests by path and filename.
 * @param target - Corresponding owned temporary-installation path.
 * @returns Lazy completion, or a typed filesystem failure; requires FileSystem.
 * @remarks Optional absent template directories are skipped. Traversal is sequential and does not launch detached recursive copy work.
 */
const copyAuthoredSource = Effect.fn('verification.modular.copySource')(
  function* (
    source: string,
    target: string,
  ): Effect.fn.Return<
    void,
    PlatformError.PlatformError,
    FileSystem.FileSystem
  > {
    const fs = yield* FileSystem.FileSystem
    if (source.includes('__tests__') || source.endsWith('.spec.ts')) return
    if (!(yield* fs.exists(source))) return
    const info = yield* fs.stat(source)
    if (info.type === 'Directory') {
      yield* fs.makeDirectory(target, { recursive: true })
      const entries = yield* fs.readDirectory(source)
      yield* Effect.forEach(
        entries,
        (entry) =>
          copyAuthoredSource(
            path.join(source, entry),
            path.join(target, entry),
          ),
        { discard: true },
      )
    } else {
      yield* fs.copyFile(source, target)
    }
  },
)

/**
 * Copy declared owners without dependencies, tests, generated outputs or repository hoisting.
 * @param destination - Empty installation root.
 * @param owners - Private first-party workspace suffixes included in this installation.
 * @returns Completion after a standalone Bun workspace manifest and authored sources exist.
 */
const copyOwners = Effect.fn('verification.modular.copyOwners')(
  function* (destination: string, owners: readonly string[]) {
    const fs = yield* FileSystem.FileSystem
    yield* fs.writeFileString(
      path.join(destination, 'package.json'),
      JSON.stringify({
        private: true,
        workspaces: ['packages/*'],
        dependencies: {
          [`@specemit/sdk-generator${owners.includes('') ? '' : '-core'}`]:
            'workspace:*',
        },
      }),
    )
    yield* Effect.forEach(
      owners,
      (owner) =>
        Effect.gen(function* () {
          const source = path.resolve(
            import.meta.dirname,
            `../../sdk-generator${owner ? `-${owner}` : ''}`,
          )
          const target = path.join(
            destination,
            'packages',
            path.basename(source),
          )
          yield* fs.makeDirectory(target, { recursive: true })
          yield* Effect.forEach(
            ['package.json', 'src', 'templates'],
            (entry) =>
              copyAuthoredSource(
                path.join(source, entry),
                path.join(target, entry),
              ),
            { discard: true },
          )
        }),
      { discard: true },
    )
  },
  (program) => observeOperation('verification.modular.copyOwners', program),
)

/** Fixture uses all five targets and both languages; generated imports decide dependencies. */
const fixtureProgram = `
import assert from 'node:assert/strict';
import { createClient } from '@specemit/sdk-generator-core';
import { generatedDependencyVersions } from '@specemit/sdk-generator-core/generator/generate/packageJson';
import path from 'node:path';
const input = {openapi:'3.0.3',info:{title:'Isolated core',version:'1'},paths:{'/health':{get:{operationId:'health',responses:{'200':{description:'OK',content:{'application/json':{schema:{type:'string'}}}}}}}}};
for (const language of ['typescript','javascript']) for (const client of ['fetch','axios','node','xhr','angular']) {
  const output = path.join(import.meta.dirname,'outputs',client+'-'+language);
  await createClient({input, output, client, includeTests:true, outputLanguage:language, package:true});
  const file = Bun.file(path.join(output,'package.json'));
  const metadata = await file.json();
  assert(!metadata.dependencies.effect);
  metadata.devDependencies = {...metadata.devDependencies, typescript:'5.5.3', '@types/node':'20.12.14'};
  for (const dependency of Object.keys(metadata.peerDependencies ?? {})) metadata.devDependencies[dependency] = generatedDependencyVersions[dependency];
  await Bun.write(file,JSON.stringify(metadata));
  await Bun.write(path.join(output,'tsconfig.json'),JSON.stringify({compilerOptions:{target:'ES2022',module:'ESNext',moduleResolution:'Bundler',strict:true,skipLibCheck:true,noEmit:true,lib:['ES2022','DOM'],types:['bun-types'],experimentalDecorators:true},include:['**/*.ts'],exclude:['node_modules']}));
}
// Also exercise the independently declared YAML dereferencing input boundary.
await Bun.write(path.join(import.meta.dirname,'contract.yaml'), 'openapi: 3.0.3\\ninfo:\\n  title: YAML\\n  version: "1"\\npaths: {}\\n');
await createClient({input:path.join(import.meta.dirname,'contract.yaml'),output:'yaml',dryRun:true});
`

/**
 * Verify production-only dependency ownership and independently compile emitted SDKs.
 * @returns Installation measurements after temporary workspaces and children have finalized.
 */
const main = Effect.scoped(
  Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem
    const directory = yield* fs.makeTempDirectoryScoped({
      prefix: 'specemit-modular-install-',
    })
    const measurements = yield* Ref.make<Readonly<Record<string, number>>>({})
    yield* Effect.forEach(
      [
        ['core', ['shared', 'config', 'templates', 'core']],
        [
          'facade',
          [
            '',
            'shared',
            'config',
            'templates',
            'core',
            'specification',
            'postman',
            'mcp',
            'scalar',
          ],
        ],
      ] as const,
      ([mode, owners]) =>
        Effect.gen(function* () {
          const installation = path.join(directory, mode)
          yield* fs.makeDirectory(installation)
          yield* copyOwners(installation, owners)
          yield* run(
            [
              'bun',
              'install',
              '--production',
              '--ignore-scripts',
              '--linker',
              'isolated',
            ],
            installation,
          )
          const packages = yield* fs.readDirectory(
            path.join(installation, 'node_modules/.bun'),
          )
          yield* Ref.update(measurements, (previous) => ({
            ...previous,
            [mode]: packages.filter((name) => name !== 'node_modules').length,
          }))
          if (mode === 'core') {
            assert(
              !packages.some((name) =>
                /scalar|postman|modelcontextprotocol|^hono@|^ajv@/.test(name),
              ),
              'Core installed optional adapters',
            )
            yield* fs.writeFileString(
              path.join(installation, 'generate.ts'),
              fixtureProgram,
            )
            yield* run(['bun', 'generate.ts'], installation)
            const outputs = yield* fs.readDirectory(
              path.join(installation, 'outputs'),
            )
            yield* Effect.forEach(
              outputs,
              (name) =>
                Effect.gen(function* () {
                  const output = path.join(installation, 'outputs', name)
                  yield* run(
                    [
                      'bun',
                      'install',
                      '--ignore-scripts',
                      '--linker',
                      'isolated',
                    ],
                    output,
                  )
                  yield* run(
                    ['bun', 'node_modules/typescript/bin/tsc', '--noEmit'],
                    output,
                  )
                  yield* run(['bun', 'test', 'tests/'], output)
                }),
              { concurrency: 2, discard: true },
            )
          }
        }),
      { discard: true },
    )
    const result = yield* Ref.get(measurements)
    const { core, facade } = result
    // Both fixed installation modes must finish before measurements are published.
    assert(core !== undefined && facade !== undefined)
    yield* Effect.logInfo('Isolated production installs verified', {
      ...result,
      passedClientBuilds: 10,
      reductionPercent: Math.round((1 - core / facade) * 100),
    })
  }),
)

BunRuntime.runMain(
  main.pipe(
    Effect.provide(BunChildProcessSpawner.layer.pipe(Layer.provide(platform))),
    Effect.provide(platform),
  ),
)
