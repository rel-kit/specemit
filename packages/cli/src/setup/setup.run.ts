/**
 * Applies the answers of the monorepo setup. Every target is generated and
 * every conflict and edit is worked out in memory first. Then the packages,
 * the configuration, the workspace declaration and the apps' `package.json`
 * files are written in that order, and the install runs last. Each file is
 * written in one step, so after a failure a second run finishes the rest.
 */
import * as Effect from 'effect/Effect'
import * as Option from 'effect/Option'
import * as Ref from 'effect/Ref'
import type { CommandContext } from '../commands/context.types'
import { commitFiles } from '../commands/commit-report'
import { planTargets } from '../commands/generate'
import { resolveRunLayout } from '../layout/run-layout'
import { ConfigFile } from '../services/config-file.service'
import { OutputWriter } from '../services/output-writer.service'
import { Reporter } from '../services/reporter.service'
import { Workspace } from '../services/workspace.service'
import type { FileEdit } from '../services/workspace.types'
import { withFormatting } from '../targets/format-files'
import { runInstall } from './setup.install'
import { reportSetup, setupClosing, typeScriptNote } from './setup.report'
import type { PreparedSetup, SetupAnswers } from './setup.types'

/**
 * Generate and check everything without changing a file.
 * @param answers - Answers of the setup.
 * @param context - Command context whose configuration is the one to save.
 * @returns The commit to run, what it would do and the edits; fails like `generate` when a target cannot be generated or a file is in the way.
 */
const prepareSetup = Effect.fn('setup.prepare')(function* (
  { workspace, loaded, targets, folders, apps }: SetupAnswers,
  context: CommandContext,
) {
  const outDir = folders.sdk
  const layout = yield* resolveRunLayout(context, outDir, targets)
  const plans = yield* planTargets(
    { layout, outDir, targets, context, canonical: loaded.canonical },
    targets,
    Option.none(),
  )
  const writer = yield* OutputWriter
  const commit = (dryRun: boolean) =>
    writer
      .commit(plans, loaded, {
        outDir,
        force: context.flags.force,
        dryRun,
        layout,
      })
      .pipe(withFormatting(context.format))
  const declaration = yield* (yield* Workspace).prepareEntries(
    workspace,
    [folders.sdk, folders.mcp].filter((folder) => folder !== undefined),
  )
  return {
    plans,
    planned: yield* commit(true),
    commit: commit(false),
    edits: [...Option.toArray(declaration), ...apps],
  } satisfies PreparedSetup
})

/**
 * Write a prepared setup.
 * @param prepared - Result of `prepareSetup`.
 * @param path - Configuration file.
 * @param answers - Answers of the setup.
 * @param context - Command context whose configuration is saved.
 * @returns The commit result; a failed write is reported with every file that had already changed.
 */
const writeSetup = Effect.fn('setup.write')(function* (
  prepared: PreparedSetup,
  path: string,
  { workspace }: SetupAnswers,
  context: CommandContext,
) {
  const configFile = yield* ConfigFile
  const service = yield* Workspace
  const reporter = yield* Reporter
  const changed = yield* Ref.make<ReadonlyArray<string>>([])
  const record = (files: ReadonlyArray<string>) =>
    Ref.update(changed, (before) => [...before, ...files])
  return yield* Effect.gen(function* () {
    const result = yield* prepared.commit
    yield* record(commitFiles(result))
    yield* configFile.write(path, context.config, {
      likeRepository: workspace.conventions.usesPrettier,
      inOneStep: true,
    })
    yield* record([path])
    yield* Effect.forEach(prepared.edits, (edit: FileEdit) =>
      Effect.andThen(service.write(edit), record([edit.path])),
    )
    return result
  }).pipe(
    Effect.tapErrorTag('Cli.OutputWriteFailed', (error) =>
      Effect.gen(function* () {
        const files = [...(yield* Ref.get(changed)), ...(error.changed ?? [])]
        if (files.length > 0)
          yield* reporter.warn(
            ['These files were already changed:', ...files].join('\n  '),
          )
      }),
    ),
  )
})

/**
 * Run the setup once every question is answered.
 * @param answers - Answers of the setup.
 * @param path - Configuration file to write.
 * @param context - Command context whose configuration is the one to save.
 * @returns Completion; fails like `generate` before anything is written, with `OutputWriteFailed` when a write fails, or with `InstallFailed` when everything is written.
 */
export const runSetup = Effect.fn('setup.run')(function* (
  answers: SetupAnswers,
  path: string,
  context: CommandContext,
) {
  const reporter = yield* Reporter
  const prepared = yield* prepareSetup(answers, context)
  const { dryRun } = context.flags
  const result = dryRun
    ? prepared.planned
    : yield* writeSetup(prepared, path, answers, context)
  yield* reportSetup(result, prepared, path, answers)
  if (!dryRun && context.config.sdk?.language !== 'javascript')
    yield* reporter.step(typeScriptNote(answers.names.sdk))
  if (answers.install) yield* runInstall(answers.workspace)
  yield* reporter.outro(setupClosing(answers, dryRun))
})
