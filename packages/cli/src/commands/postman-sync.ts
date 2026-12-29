/**
 * `specemit postman sync [spec] --collection <file>`: updates an existing
 * Postman collection from the specification, keeping its scripts and custom
 * content, and reports the added, changed and removed requests. The updated
 * collection replaces the `--collection` file (or is only reported with
 * `--dry-run`); `--report <file>` writes the change list as JSON. This is not
 * a generated target, so it writes no manifest.
 */
import * as Effect from 'effect/Effect'
import * as Option from 'effect/Option'
import { Command, Flag } from 'effect/cli'
import { readTextFile, writeTextFile } from '../services/file-io'
import { Prompter } from '../services/prompter.service'
import { Reporter } from '../services/reporter.service'
import { SpecSource } from '../services/spec-source.service'
import { PostmanTarget } from '../targets'
import { withFormatting } from '../targets/format-files'
import type { PostmanSyncResult } from '../targets/postman.target.types'
import type { CommandContext } from './context.types'
import { commandContext } from './context'
import { specArgument } from './inspect'
import { resolveInput } from './resolve'
import { resolvePostmanSyncOptions } from './target-options'
import { syncResultLines } from './postman-sync.report'

/** `postman sync`-specific options. */
const syncFlags = {
  spec: specArgument,
  collection: Flag.String('collection').pipe(
    Flag.withDescription(
      'Postman collection file to update (or "postman.collection" in the config)',
    ),
    Flag.optional,
  ),
  syncExamples: Flag.Boolean('sync-examples').pipe(
    Flag.withDescription(
      'Refresh example responses from the specification (default: off)',
    ),
    Flag.optional,
  ),
  deleteOrphans: Flag.Boolean('delete-orphans').pipe(
    Flag.withDescription(
      'Delete requests the specification no longer has (default: off)',
    ),
    Flag.optional,
  ),
  report: Flag.String('report').pipe(
    Flag.withDescription(
      'Write the added, changed and removed requests to this JSON file',
    ),
    Flag.optional,
  ),
}

/**
 * Resolve the collection file: flag → `postman.collection` in the config → a question.
 * @param flag - `--collection`.
 * @param context - Command context with the loaded config.
 * @returns The path; `MissingAnswer` (exit 2) when nothing supplies it and nothing can ask.
 */
const resolveCollection = Effect.fn('cli.postman.sync.collection')(function* (
  flag: Option.Option<string>,
  context: CommandContext,
) {
  const supplied = Option.orElse(flag, () =>
    Option.fromNullishOr(context.config.postman?.collection),
  )
  if (Option.isSome(supplied)) return supplied.value
  const prompter = yield* Prompter
  return yield* prompter.text({
    id: 'collection',
    label: 'collection file',
    flag: '--collection',
    configKey: 'postman.collection',
    message: 'Which Postman collection should be updated?',
    placeholder: './api.postman_collection.json',
  })
})

/**
 * Write the updated collection and the optional report, unless this is a dry run.
 * @param collection - Collection path.
 * @param report - `--report` path, if given.
 * @param result - Sync result.
 * @param dryRun - Whether nothing may be written.
 * @returns Completion; `OutputWriteFailed` when a write fails.
 */
const writeResults = Effect.fn('cli.postman.sync.write')(function* (
  collection: string,
  report: Option.Option<string>,
  result: PostmanSyncResult,
  dryRun: boolean,
) {
  if (dryRun) return
  yield* writeTextFile(collection, result.collection)
  if (Option.isSome(report))
    yield* writeTextFile(
      report.value,
      `${JSON.stringify({ changes: result.changes, retained: result.retained }, null, 2)}\n`,
    )
})

/** `specemit postman sync`. */
export const postmanSyncCommand = Command.make(
  'sync',
  syncFlags,
  Effect.fn('cli.postman.sync')(function* (flags) {
    const context = yield* commandContext()
    const reporter = yield* Reporter
    yield* reporter.intro('specemit postman sync')
    const input = yield* resolveInput(flags.spec, context)
    const collection = yield* resolveCollection(flags.collection, context)
    const options = resolvePostmanSyncOptions(
      {
        syncExamples: Option.getOrUndefined(flags.syncExamples),
        deleteOrphans: Option.getOrUndefined(flags.deleteOrphans),
      },
      context.config,
    )
    // Read the collection first, so a wrong path fails before any validation work.
    const existing = yield* readTextFile(collection, '--collection')
    const loaded = yield* reporter.task(
      'Validating specification',
      (yield* SpecSource).load(input, context.loadOptions),
    )
    const result = yield* reporter.task(
      'Updating collection',
      (yield* PostmanTarget)
        .sync(loaded.canonical, existing, options)
        .pipe(withFormatting(context.format)),
    )
    const dryRun = context.flags.dryRun
    yield* writeResults(collection, flags.report, result, dryRun)
    yield* reporter.result({
      command: 'postman sync',
      lines: syncResultLines(collection, result, dryRun),
      data: {
        collection,
        written: !dryRun,
        changes: result.changes.map((change) => ({ ...change })),
        retained: result.retained,
        diagnostics: result.diagnostics.map(({ code, severity, message }) => ({
          code,
          severity,
          message,
        })),
      },
    })
    yield* reporter.outro(dryRun ? 'Dry run complete.' : 'Done.')
  }),
).pipe(
  Command.withDescription(
    'Update an existing Postman collection from the specification',
  ),
  Command.withExamples([
    {
      command:
        'specemit postman sync ./openapi.json --collection ./api.postman_collection.json --report ./changes.json',
      description: 'Update the collection and list what changed',
    },
  ]),
)
