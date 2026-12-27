'use client'

/**
 * The hero's companion: a terminal block with the install-and-run command and
 * the interactive session it starts. A two-option runner switch (`npx` or
 * `bunx`) changes the command line and what the copy button copies; the
 * session below is the transcribed run from `cli-session.ts`, rendered by
 * `SessionTranscript`. Everything wraps inside the block at narrow widths.
 */
import { useState } from 'react'
import type { CliRunner } from './cli-commands'
import { cliCommands, cliRunners, commandText } from './cli-commands'
import { CopyButton } from './copy-button'
import { SessionTranscript } from './session-transcript'

/**
 * The terminal block shown beside the hero headline.
 * @returns The runner switch, the copyable command and the session.
 */
export const TerminalSession = () => {
  const [runner, setRunner] = useState<CliRunner>('npx')
  const command = commandText(cliCommands.start, runner)

  return (
    <figure
      aria-labelledby="hero-terminal-caption"
      className="relative border border-border bg-background text-left shadow-[0_1px_2px_color-mix(in_srgb,var(--foreground)_4%,transparent)]"
    >
      <figcaption id="hero-terminal-caption" className="sr-only">
        Run Specemit, then answer its questions about your spec, the outputs and
        the output folder.
      </figcaption>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted px-3 py-2">
        <div
          role="group"
          aria-label="Package runner"
          className="flex rounded-sm border border-border bg-background p-0.5"
        >
          {cliRunners.map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={runner === option}
              onClick={() => setRunner(option)}
              className="h-8 min-w-14 rounded-[3px] px-3 font-mono text-xs font-semibold text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring aria-pressed:bg-foreground aria-pressed:text-background motion-reduce:transition-none"
            >
              {option}
            </button>
          ))}
        </div>
        <span className="hidden font-mono text-[11px] uppercase text-muted-foreground sm:inline">
          Node.js 22.19+ · Bun 1.3.10+
        </span>
      </div>
      <div className="flex items-center gap-3 border-b border-border px-4 py-3">
        <code
          className="min-w-0 flex-1 font-mono text-sm font-semibold text-foreground [overflow-wrap:anywhere]"
          data-command="start"
        >
          <span aria-hidden="true" className="select-none text-primary">
            ${' '}
          </span>
          {command}
        </code>
        <CopyButton text={command} label={`Copy ${command}`} />
      </div>
      <div className="px-4 py-4">
        <SessionTranscript />
      </div>
    </figure>
  )
}
