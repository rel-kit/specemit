/**
 * Proves that the packed `specemit` CLI works away from the workspace:
 * `bun run verify:cli-package`. It builds the CLI, runs `npm pack`, installs the
 * tarball with npm into an empty temporary project (a real registry install of
 * its declared dependencies), audits the tarball (required files, nothing that
 * must not ship, every third-party import declared), then runs `--version`,
 * `--help`, `inspect`, `generate` (sdk, docs, scalar, postman, mcp) and
 * `convert` (openapi) on three fixtures under Node and under Bun. It requires
 * identical files from both runtimes, every file to match its
 * `specemit.manifest.json` hash, a re-run to change nothing and the generated
 * SDK to type-check. The first failed check is named and stops the run.
 *
 * Options (environment): `VERIFY_NODE`, `VERIFY_BUN` (executables),
 * `VERIFY_SKIP_BUILD=true` (pack the existing `dist/`), `VERIFY_REGISTRY` (npm
 * registry URL). Needs network access for the install. Nothing is published,
 * and no temporary folder or process is left behind. The program is in
 * `verify-cli-package/`.
 */
import * as BunChildProcessSpawner from '@effect/platform-bun/BunChildProcessSpawner'
import * as BunFileSystem from '@effect/platform-bun/BunFileSystem'
import * as BunPath from '@effect/platform-bun/BunPath'
import * as BunRuntime from '@effect/platform-bun/BunRuntime'
import * as Console from 'effect/Console'
import * as Effect from 'effect/Effect'
import * as Layer from 'effect/Layer'
import { CliPackage } from './verify-cli-package/cli-package.service'
import { CommandRunner } from './verify-cli-package/command-runner.service'
import { InstalledCli } from './verify-cli-package/installed-cli.service'
import { OutputTree } from './verify-cli-package/output-tree.service'
import { PackageAudit } from './verify-cli-package/package-audit.service'
import { VerifySettings } from './verify-cli-package/verify.settings'
import { verifyCliPackage } from './verify-cli-package/verify.workflow'
import { TempWorkspace } from './verify-cli-package/workspace.service'

const platform = Layer.mergeAll(BunFileSystem.layer, BunPath.layer)
const runner = CommandRunner.layer.pipe(
  Layer.provide(BunChildProcessSpawner.layer.pipe(Layer.provide(platform))),
)
const settings = VerifySettings.layer
const packaging = Layer.mergeAll(CliPackage.layer, InstalledCli.layer).pipe(
  Layer.provideMerge(runner),
  Layer.provideMerge(settings),
)
const services = Layer.mergeAll(
  TempWorkspace.layer,
  PackageAudit.layer,
  OutputTree.layer,
).pipe(Layer.provideMerge(packaging), Layer.provideMerge(platform))

const program = verifyCliPackage().pipe(
  Effect.flatMap((summary) =>
    Console.log(
      `\nVerified ${summary.packageId}: ${summary.tarballFiles} files in the tarball (${summary.tarballBytes} bytes), ` +
        `${summary.scenarios} runs, ${summary.outputFiles} generated files hash-checked.`,
    ),
  ),
  Effect.tapError((error) => Console.error(`\n${error.message}`)),
  Effect.provide(services),
)

// The failure is printed above, in one message; runMain only sets the exit code.
BunRuntime.runMain(program, { disableErrorReporting: true })
