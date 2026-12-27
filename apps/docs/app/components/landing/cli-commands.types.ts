/**
 * Types for the commands the landing page shows. `cli-commands.ts` owns the
 * data; the landing components render it, and specs (the landing command
 * check here, the guide coverage check in phase 7) read it to prove every
 * command and flag exists in the real `specemit` command tree.
 */

/** How the page runs the CLI: `npx specemit …` or `bunx specemit …`. */
export type CliRunner = 'npx' | 'bunx'

/** The five generated outputs, in the order the page lists them. */
export type CliOutputTarget = 'sdk' | 'docs' | 'scalar' | 'postman' | 'mcp'

/** Every command the page shows, by a stable id. */
export type CliCommandId =
  | 'start'
  | CliOutputTarget
  | 'generate'
  | 'preview'
  | 'postmanSync'
  | 'mcpServe'
  | 'generateFromConfig'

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

/** One option a command card lists beside its command, shown as text. */
export interface CliOptionHint {
  /** The flag as the CLI spells it, e.g. `--client`. */
  readonly flag: string
  /** Accepted values or a placeholder, e.g. `fetch|axios|node`. */
  readonly value?: string
}

/** One output card: what the target writes and the command that writes it. */
export interface CliOutputCard {
  /** The target, which is also the command id and the output subfolder. */
  readonly target: CliOutputTarget
  /** Display name, e.g. "Scalar reference". */
  readonly title: string
  /** Folder the target writes inside the output folder, e.g. `sdk/`. */
  readonly folder: string
  /** One or two sentences on what the developer ends up with. */
  readonly summary: string
  /** Options worth knowing; each flag must exist on the target's command. */
  readonly options: ReadonlyArray<CliOptionHint>
}
