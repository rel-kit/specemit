/**
 * One scenario: the packed CLI, launched by one runtime, generating one
 * specification. It runs `inspect`, `generate` for sdk, docs, scalar, postman
 * and mcp, and `convert` for the openapi target into one output folder, then
 * checks that folder against its manifest (every file listed, every hash
 * right), runs the same commands again and requires every file untouched. The
 * snapshot is returned so the workflow can compare the two runtimes. All
 * commands are non-interactive: no terminal, `--yes`, `CI=1`.
 */
import path from 'node:path'
import * as Effect from 'effect/Effect'
import { InstalledCli } from './installed-cli.service'
import { differences } from './output-tree.compare'
import { OutputTree } from './output-tree.service'
import { inspectProblems, missingTargets } from './scenario.checks'
import type { ScenarioResult } from './scenario.types'
import { generateTargets } from './verify.matrix'
import { requireClean, step } from './verify.step'
import type { Fixture, RuntimeName } from './verify.types'
import { VerifySettings } from './verify.settings'

/** Every target folder a scenario must produce: the five generated ones plus `openapi`. */
const writtenTargets = [...generateTargets, 'openapi']

/**
 * Write all six targets into one output folder.
 * @param runtime - The runtime launching the CLI.
 * @param project - The project folder.
 * @param spec - Absolute specification path.
 * @param out - Output folder relative to the project.
 * @returns Nothing; fails with `CommandFailed` when either command exits non-zero.
 */
const writeAll = Effect.fn('scenario.writeAll')(function* (
  runtime: RuntimeName,
  project: string,
  spec: string,
  out: string,
) {
  const cli = yield* InstalledCli
  const targets = generateTargets.flatMap((target) => ['-t', target])
  yield* cli.run(runtime, project, [
    'generate',
    spec,
    ...targets,
    '--yes',
    '-o',
    out,
  ])
  yield* cli.run(runtime, project, ['convert', spec, '--yes', '-o', out])
})

/**
 * Run the CLI against one specification and check its output.
 * @param project - The project the tarball is installed in.
 * @param runtime - `node` or `bun`.
 * @param fixture - The specification to generate.
 * @returns The first run's snapshot; fails with the first `CheckFailed`.
 */
export const runScenario = Effect.fn('runScenario')(function* (
  project: string,
  runtime: RuntimeName,
  fixture: Fixture,
) {
  const cli = yield* InstalledCli
  const tree = yield* OutputTree
  const { repository } = yield* VerifySettings
  const label = `${runtime} ${fixture.id}`
  const spec = path.join(repository, fixture.path)
  const out = path.join('out', runtime, fixture.id)
  const outDir = path.join(project, out)
  yield* requireClean(
    `${label}: inspect --json`,
    Effect.map(cli.run(runtime, project, ['inspect', spec, '--json']), (r) =>
      inspectProblems(r.stdout),
    ),
  )
  yield* step(
    `${label}: generate sdk docs scalar postman mcp + convert`,
    writeAll(runtime, project, spec, out),
  )
  const first = yield* step(`${label}: read output tree`, tree.snapshot(outDir))
  yield* requireClean(
    `${label}: every target written`,
    Effect.succeed(missingTargets(first, writtenTargets)),
  )
  yield* requireClean(
    `${label}: manifest hashes (${first.size} files)`,
    tree.manifestProblems(outDir, first),
  )
  yield* step(`${label}: re-run`, writeAll(runtime, project, spec, out))
  const second = yield* step(
    `${label}: read output tree again`,
    tree.snapshot(outDir),
  )
  yield* requireClean(
    `${label}: re-run changes nothing`,
    Effect.succeed(differences(first, second, { mtime: true })),
  )
  return { runtime, fixture, snapshot: first } satisfies ScenarioResult
})
