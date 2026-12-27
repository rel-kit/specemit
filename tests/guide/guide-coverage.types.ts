/**
 * Shapes shared by the guide coverage check: what the CLI's command tree
 * declares, what the guide's pages contain, and the gaps found between them.
 * `guide-coverage.ts` builds these values; `guide-coverage.test.ts` asserts on
 * them. Everything here is plain readonly data with no behavior.
 */

/** One command of the CLI and the options only that command declares. */
export interface CommandEntry {
  /** Subcommand names after `specemit`, such as `['postman', 'sync']`. */
  readonly path: ReadonlyArray<string>
  /** Subcommand names directly below this command, such as `['sync']`. */
  readonly children: ReadonlyArray<string>
  /** Every spelling of the command's own options, such as `--client`, `-t`. */
  readonly options: ReadonlyArray<string>
}

/** The CLI surface the guide must cover, read from the real command tree. */
export interface CliSurface {
  /** Every command below the root, in tree order. */
  readonly commands: ReadonlyArray<CommandEntry>
  /** Spellings of the options every command accepts, such as `--json`, `-o`, `--help`. */
  readonly sharedOptions: ReadonlyArray<string>
}

/** One Markdown page of the guide. */
export interface GuidePage {
  /** Path of the page below the guide's `docs/` folder, with `/` separators. */
  readonly file: string
  /** The page's full text. */
  readonly text: string
}

/** One command or option that no guide page explains. */
export interface CoverageGap {
  /** What is missing: a whole command, or an option. */
  readonly kind: 'command' | 'option'
  /** The command as typed (`specemit postman sync`) or the option spelling. */
  readonly subject: string
  /** Why it is a gap, in a sentence that names what to add. */
  readonly detail: string
}
