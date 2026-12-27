/**
 * The `CliPackage` service: turns the workspace's CLI into an installed
 * package the same way a consumer would get it. `build` runs the package's own
 * build, `pack` runs `npm pack --json` and decodes its report with
 * `effect/Schema`, and `install` runs a real `npm install` of the tarball into
 * an empty project, so the declared dependencies come from the registry and
 * nothing is linked from the monorepo. Nothing here publishes: `npm pack` and
 * `npm install <file>` never contact a registry for the package itself.
 */
import path from 'node:path'
import * as Context from 'effect/Context'
import * as Effect from 'effect/Effect'
import * as Layer from 'effect/Layer'
import * as Schema from 'effect/Schema'
import type { CliPackageShape } from './cli-package.types'
import { CommandRunner } from './command-runner.service'
import { OutputFailed } from './verify.errors'
import { VerifySettings } from './verify.settings'
export type * from './cli-package.types'

/** The part of `npm pack --json` this verification reads. */
const PackOutput = Schema.fromJsonString(
  Schema.Array(
    Schema.Struct({
      id: Schema.String,
      filename: Schema.String,
      size: Schema.Number,
      files: Schema.Array(Schema.Struct({ path: Schema.String })),
    }),
  ),
)

/** Build and install take minutes on a cold cache. */
const slowCommand = 600_000

/**
 * Decode `npm pack --json` output.
 * @param stdout - The command's standard output.
 * @param destination - Folder the tarball was written to.
 * @returns The pack report; `OutputFailed` when the output is not the expected JSON.
 */
const decodePack = Effect.fn('CliPackage.decodePack')(function* (
  stdout: string,
  destination: string,
) {
  const [report] = yield* Schema.decodeUnknownEffect(PackOutput)(stdout).pipe(
    Effect.mapError(
      (error) =>
        new OutputFailed({ path: 'npm pack --json', detail: error.message }),
    ),
  )
  if (report === undefined)
    return yield* new OutputFailed({
      path: 'npm pack --json',
      detail: 'npm pack reported no package',
    })
  return {
    tarball: path.join(destination, report.filename),
    id: report.id,
    files: report.files.map((file) => file.path),
    bytes: report.size,
  }
})

/** Builds, packs and installs the CLI package. */
export class CliPackage extends Context.Service<CliPackage, CliPackageShape>()(
  'specemit/verify/CliPackage',
) {
  /** Capture the runner and settings; define the three operations over them. */
  static readonly make = Effect.gen(function* () {
    const runner = yield* CommandRunner
    const { repository, cliPackage, options } = yield* VerifySettings
    const env = { PATH: options.isolatedPath }
    const build: CliPackageShape['build'] = Effect.fn('CliPackage.build')(
      function* () {
        if (options.skipBuild) return yield* Effect.logInfo('build skipped')
        yield* runner.succeed({
          command: options.bunCommand,
          args: ['run', '--cwd', 'packages/cli', 'build'],
          cwd: repository,
          timeoutMs: slowCommand,
        })
      },
    )
    const pack: CliPackageShape['pack'] = Effect.fn('CliPackage.pack')(
      function* (destination) {
        const { stdout } = yield* runner.succeed({
          command: 'npm',
          args: ['pack', '--json', '--pack-destination', destination],
          cwd: cliPackage,
          env,
          timeoutMs: slowCommand,
        })
        return yield* decodePack(stdout, destination)
      },
    )
    const install: CliPackageShape['install'] = Effect.fn('CliPackage.install')(
      function* (project, tarball) {
        const registry = options.registry
          ? ['--registry', options.registry]
          : []
        yield* runner.succeed({
          command: 'npm',
          args: ['install', '--no-audit', '--no-fund', ...registry, tarball],
          cwd: project,
          env,
          timeoutMs: slowCommand,
        })
      },
    )
    return CliPackage.of({ build, pack, install })
  })

  /** The live Layer; needs `CommandRunner` and `VerifySettings`. */
  static readonly layer = Layer.effect(this, this.make)
}
