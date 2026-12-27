/**
 * Compares the Specemit CLI's real command tree with the guide's pages. The
 * tree is read the way `tests/ui/landing-commands.test.ts` reads it: each
 * command's help document is captured through effect/cli's public formatter
 * hook while running `<path> --help`, so nothing generates or touches the disk.
 * The pages are read from `apps/guide/docs` through the platform file system.
 * `guide-coverage.gaps.ts` holds the pure comparison.
 */
import * as BunServices from '@effect/platform-bun/BunServices'
import * as Effect from 'effect/Effect'
import * as FileSystem from 'effect/FileSystem'
import * as Layer from 'effect/Layer'
import { CliConfig, CliOutput, Command, GlobalFlag } from 'effect/cli'
import type { HelpDoc } from 'effect/cli/HelpDoc'
import { specemitCommand } from '../../packages/cli/src/commands/app'
import type {
  CliSurface,
  CommandEntry,
  GuidePage,
} from './guide-coverage.types'

/** Absolute path of the guide's content folder. */
export const guideDocsRoot = new URL('../../apps/guide/docs', import.meta.url)
  .pathname

/**
 * The built-in flags the shipped `specemit` keeps (see `cliConfig` in
 * `packages/cli/src/main.ts`, which is not exported). Without this layer the
 * command tree also reports effect/cli's `--wizard`, which the CLI removes.
 */
const shippedBuiltIns = CliConfig.layer({
  builtIns: [
    GlobalFlag.Help,
    GlobalFlag.Version,
    GlobalFlag.Completions,
    GlobalFlag.LogLevel,
  ],
})

/**
 * The help document of one command path.
 * @param path - Subcommand names after `specemit`.
 * @returns An effect that runs `<path> --help` and yields the captured document.
 */
const helpDoc = Effect.fn('guide.helpDoc')(function* (
  path: ReadonlyArray<string>,
) {
  const captured: Array<HelpDoc> = []
  const formatter: CliOutput.Formatter = {
    ...CliOutput.defaultFormatter(),
    formatHelpDoc: (doc) => {
      captured.push(doc)
      return ''
    },
  }
  // `--help` is answered by the parser before any handler runs, so the
  // services the command tree's handlers require (ConfigFile, Prompter, ...)
  // are never touched; only the CLI output formatter and platform are used.
  // A parse failure still fails the effect, which `runPromise` rejects.
  const run = Command.runWith(specemitCommand, { version: 'test' })([
    ...path,
    '--help',
  ]) as Effect.Effect<void>
  yield* run.pipe(
    Effect.provide(
      Layer.mergeAll(
        CliOutput.layer(formatter),
        shippedBuiltIns,
        BunServices.layer,
      ),
    ),
  )
  const doc = captured[0]
  if (!doc) return yield* Effect.die(`no help for "${path.join(' ')}"`)
  return doc
})

/**
 * Every spelling a document's flags accept.
 * @param flags - Flag documents from a help document.
 * @returns `--name` and each alias as typed, such as `--out` and `-o`.
 */
const spellings = (flags: HelpDoc['flags'] | undefined): Array<string> =>
  (flags ?? []).flatMap((flag) => [`--${flag.name}`, ...flag.aliases])

/**
 * One command and, recursively, everything below it.
 * @param path - Subcommand names after `specemit`.
 * @param shared - Spellings of the options every command accepts; a command's
 * help may list them among its own flags, so they are not counted as its own.
 * @returns The command's own entry followed by its descendants' entries.
 */
const walk = Effect.fn('guide.walk')(function* (
  path: ReadonlyArray<string>,
  shared: ReadonlySet<string>,
): Effect.fn.Return<ReadonlyArray<CommandEntry>> {
  const doc = yield* helpDoc(path)
  const children = (doc.subcommands ?? []).flatMap((group) =>
    group.commands.map((command) => command.name),
  )
  const here: CommandEntry = {
    path,
    children,
    options: spellings(doc.flags).filter((option) => !shared.has(option)),
  }
  const below = yield* Effect.forEach(children, (name) =>
    walk([...path, name], shared),
  )
  return [here, ...below.flat()]
})

/**
 * Read the CLI surface from the real command tree.
 * @returns Every command below the root and the options shared by all of them.
 */
export const readSurface = Effect.fn('guide.readSurface')(function* () {
  const root = yield* helpDoc([])
  const sharedOptions = [
    ...spellings(root.flags),
    ...spellings(root.globalFlags),
  ]
  const entries = yield* walk([], new Set(sharedOptions))
  return {
    commands: entries.filter((entry) => entry.path.length > 0),
    sharedOptions,
  } satisfies CliSurface
})

/**
 * Read every Markdown page of the guide.
 * @returns The pages, sorted by file name, with their text.
 */
export const readGuidePages = Effect.fn('guide.readPages')(function* () {
  const fs = yield* FileSystem.FileSystem
  const entries = yield* fs.readDirectory(guideDocsRoot, { recursive: true })
  const files = entries.filter((entry) => /\.mdx?$/.test(entry)).sort()
  return yield* Effect.forEach(files, (file) =>
    fs
      .readFileString(`${guideDocsRoot}/${file}`)
      .pipe(Effect.map((text): GuidePage => ({ file, text }))),
  )
})
