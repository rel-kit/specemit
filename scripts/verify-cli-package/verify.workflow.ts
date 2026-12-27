/**
 * The verification workflow, in the order a release manager would do it by
 * hand: create an isolated project, build and pack the CLI, install the tarball
 * from the registry, audit what shipped, smoke-test the executable under Node
 * and Bun, then generate every target from each fixture under both runtimes,
 * compare the two runtimes byte for byte and type-check the generated SDK.
 * Everything acquired (temporary folders, child processes) lives in one scope,
 * so it is released on success, on the first failed check and on interruption.
 * The first failure ends the run with a `CheckFailed` naming that check.
 */
import path from 'node:path'
import * as Console from 'effect/Console'
import * as Effect from 'effect/Effect'
import { CliPackage } from './cli-package.service'
import { InstalledCli } from './installed-cli.service'
import { differences } from './output-tree.compare'
import { PackageAudit } from './package-audit.service'
import { runScenario } from './scenario'
import { helpProblems, versionProblems } from './scenario.checks'
import type { ScenarioResult, VerifySummary } from './scenario.types'
import { typecheckSdk } from './sdk-typecheck'
import { fixtures, runtimeNames } from './verify.matrix'
import { VerifySettings } from './verify.settings'
import { requireClean, step } from './verify.step'
import type { Fixture, PackReport, Workspace } from './verify.types'
import { TempWorkspace } from './workspace.service'

/**
 * Build, pack and install the CLI into the isolated project, then audit it.
 * @param workspace - The temporary folders.
 * @returns The pack report.
 */
const packAndInstall = Effect.fn('verify.packAndInstall')(function* (
  workspace: Workspace,
) {
  const settings = yield* VerifySettings
  const folders = yield* TempWorkspace
  const cliPackage = yield* CliPackage
  const audit = yield* PackageAudit
  yield* requireClean(
    'project is isolated from the workspace',
    folders.isolation(workspace, settings.repository),
  )
  yield* step('build the CLI', cliPackage.build())
  const report = yield* step('npm pack', cliPackage.pack(workspace.pack))
  yield* Console.log(
    `  packed ${report.id}: ${report.files.length} files, ${report.bytes} bytes`,
  )
  yield* step(
    'npm install of the tarball',
    cliPackage.install(workspace.project, report.tarball),
  )
  const installed = path.join(workspace.project, 'node_modules', 'specemit')
  yield* requireClean('tarball contents', audit.contents(report, installed))
  yield* requireClean(
    'every third-party import in dist is declared',
    audit.imports(installed),
  )
  return report
})

/**
 * Smoke-test the executable: `--version`, `--help`, and the `.bin` link.
 * @param project - The project the tarball is installed in.
 * @param report - The pack report, for the expected version.
 */
const smokeTest = Effect.fn('verify.smokeTest')(function* (
  project: string,
  report: PackReport,
) {
  const cli = yield* InstalledCli
  const version = report.id.slice(report.id.lastIndexOf('@') + 1)
  yield* Effect.forEach(
    runtimeNames,
    (runtime) =>
      Effect.all(
        [
          requireClean(
            `${runtime}: --version`,
            Effect.map(cli.run(runtime, project, ['--version']), (r) =>
              versionProblems(r.stdout, version),
            ),
          ),
          requireClean(
            `${runtime}: --help lists every command`,
            Effect.map(cli.run(runtime, project, ['--help']), (r) =>
              helpProblems(r.stdout),
            ),
          ),
        ],
        { discard: true },
      ),
    { concurrency: 2, discard: true },
  )
  yield* requireClean(
    '.bin/specemit link: --version',
    Effect.map(cli.runLink(project, ['--version']), (r) =>
      versionProblems(r.stdout, version),
    ),
  )
})

/**
 * Generate one fixture under every runtime, compare them and type-check the SDK.
 * @param project - The project the tarball is installed in.
 * @param fixture - The specification.
 * @returns The scenario results, one per runtime.
 */
const exerciseFixture = Effect.fn('verify.exerciseFixture')(function* (
  project: string,
  fixture: Fixture,
) {
  const results: ReadonlyArray<ScenarioResult> = yield* Effect.forEach(
    runtimeNames,
    (runtime) => runScenario(project, runtime, fixture),
    { concurrency: 2 },
  )
  const [first, ...others] = results
  for (const other of others)
    yield* requireClean(
      `${fixture.id}: ${first?.runtime} and ${other.runtime} write identical files`,
      Effect.succeed(
        differences(first?.snapshot ?? new Map(), other.snapshot, {
          mtime: false,
        }),
      ),
    )
  const sdk = path.join(
    project,
    'out',
    first?.runtime ?? 'node',
    fixture.id,
    'sdk',
  )
  yield* step(
    `${fixture.id}: generated SDK type-checks`,
    typecheckSdk(project, sdk, fixture.id),
  )
  return results
})

/**
 * Run the whole verification.
 * @returns Totals for the final report; fails with the first `CheckFailed`, a startup `ConfigError`, after every resource is released.
 */
export const verifyCliPackage = Effect.fn('verifyCliPackage')(function* () {
  const folders = yield* TempWorkspace
  return yield* Effect.scoped(
    Effect.gen(function* () {
      const workspace = yield* step(
        'create the temporary project',
        folders.create(),
      )
      const report = yield* packAndInstall(workspace)
      yield* smokeTest(workspace.project, report)
      const results = yield* Effect.forEach(fixtures, (fixture) =>
        exerciseFixture(workspace.project, fixture),
      )
      const all = results.flat()
      return {
        packageId: report.id,
        tarballFiles: report.files.length,
        tarballBytes: report.bytes,
        outputFiles: all.reduce((sum, r) => sum + r.snapshot.size, 0),
        scenarios: all.length,
      } satisfies VerifySummary
    }),
  )
})
