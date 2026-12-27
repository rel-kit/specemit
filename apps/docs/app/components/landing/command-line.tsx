'use client'

/**
 * One copyable command, as the outputs, workflow and preview sections show
 * it: a `$` prompt (decorative), the exact command text in mono, and a
 * `CopyButton` that copies that same text. Long commands wrap inside the box
 * at any width instead of widening the page; the text stays selectable.
 */
import type { CliCommand, CliRunner } from './cli-commands'
import { commandText } from './cli-commands'
import { CopyButton } from './copy-button'

type CommandLineProps = {
  /** The command from `cliCommands`. */
  command: CliCommand
  /** Runner to show; `npx` by default. */
  runner?: CliRunner
}

/**
 * Render one command with its copy control.
 * @param props - The command and the runner to show it with.
 * @returns A bordered command row.
 */
export const CommandLine = ({ command, runner = 'npx' }: CommandLineProps) => {
  const text = commandText(command, runner)
  return (
    <div className="flex items-start gap-3 border border-border bg-muted py-2 pl-3 pr-2">
      <code
        className="min-w-0 flex-1 py-1.5 font-mono text-[12.5px] leading-5 sm:text-[13px] text-foreground [overflow-wrap:anywhere]"
        data-command={command.id}
      >
        <span aria-hidden="true" className="select-none text-primary">
          ${' '}
        </span>
        {text}
      </code>
      <CopyButton text={text} label={`Copy ${text}`} />
    </div>
  )
}
