'use client'

/**
 * Copies the agent prompt: the agents' marks, then "Copy prompt", which
 * becomes "Copied" for a moment. Every label shares one cell so the
 * button never changes width.
 */
import { AgentMarks } from './agent-marks'
import { agentPrompt } from './agent-prompt'
import type { CopyState } from './use-copy'
import { useCopy } from './use-copy'

const labels: Record<CopyState, string> = {
  idle: 'Copy prompt',
  copied: 'Copied',
  failed: 'Copy failed',
}

/**
 * The agent counterpart of the "Quick start" button.
 * @returns The button and its live region.
 */
export const AgentPromptButton = () => {
  const { state, announcement, copy } = useCopy(agentPrompt)
  return (
    <>
      <button
        type="button"
        aria-label="Copy prompt for a coding agent"
        data-state={state}
        onClick={copy}
        className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-md border border-foreground/25 bg-background px-4 text-base font-bold text-foreground transition-[transform,background-color] duration-150 hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:scale-[0.97] motion-reduce:transition-none motion-reduce:active:scale-100"
      >
        <AgentMarks />
        <span aria-hidden="true" className="grid text-left">
          {(Object.keys(labels) as CopyState[]).map((key) => (
            <span
              key={key}
              className={`col-start-1 row-start-1 whitespace-nowrap ${key === state ? '' : 'invisible'}`}
            >
              {labels[key]}
            </span>
          ))}
        </span>
      </button>
      <span role="status" aria-live="polite" className="sr-only">
        {announcement}
      </span>
    </>
  )
}
