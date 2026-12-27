/**
 * Types for the commands the landing page shows. `cli-commands.ts` owns the
 * data; the landing components render it, and specs (the landing command
 * check here, the guide coverage check in phase 7) read it to prove every
 * command and flag exists in the real `specemit` command tree.
 */

/** The five generated outputs, in the order the page lists them. */
export type CliOutputTarget = 'sdk' | 'docs' | 'scalar' | 'postman' | 'mcp'

/** Every command the page shows, by a stable id. */
export type CliCommandId =
  | 'start'
  | CliOutputTarget
  | 'generate'
  | 'preview'
  | 'previewInstall'
  | 'postmanSync'
  | 'mcpServe'
  | 'generateFromConfig'
  | 'generateDryRun'
  | 'init'
  | 'inspect'
  | 'convert'
  | 'schema'
  | 'agentInspect'
  | 'agentDryRun'
  | 'agentGenerate'

/** One command line the page shows, split so a spec can check it against the CLI. */
export interface CliCommand {
  /** Stable id the components look commands up by. */
  readonly id: CliCommandId
  /**
   * Subcommand names after `specemit`, e.g. `['postman', 'sync']`; empty for
   * bare `specemit`, which starts the interactive flow.
   */
  readonly path: ReadonlyArray<string>
  /**
   * Arguments after the subcommand path, one token per shell word, exactly as
   * displayed: positional values, `--flag` names, aliases such as `-t`, and
   * flag values. A token is never quoted, so none may contain a space.
   */
  readonly args: ReadonlyArray<string>
}

/** One row of the command reference. */
export interface CliReferenceEntry {
  /** The command the row shows and copies. */
  readonly id: CliCommandId
  /** What the command does, in one sentence. */
  readonly summary: string
}

/** A titled group of rows in the command reference. */
export interface CliReferenceGroup {
  /** Group heading, sentence case. */
  readonly title: string
  readonly entries: ReadonlyArray<CliReferenceEntry>
}
