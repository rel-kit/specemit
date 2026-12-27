/** What the CLI printed, line by line, from `cli-output.ts`. */
import type { OutputLine } from './cli-output'

const toneClass: Record<OutputLine['tone'], string> = {
  strong: 'text-foreground',
  change: 'text-primary',
  muted: 'text-muted-foreground',
}

/**
 * Printed lines in mono, one block per line so indentation survives wrapping.
 * @param props - The recorded lines and the accessible name of the block.
 * @returns A preformatted block.
 */
export const OutputLines = ({
  lines,
  label,
}: {
  lines: ReadonlyArray<OutputLine>
  label: string
}) => (
  <pre
    aria-label={label}
    className="whitespace-pre-wrap px-4 py-3 font-mono text-[13px] leading-6 [overflow-wrap:anywhere]"
    role="group"
  >
    {lines.map((line, index) => (
      <span key={index} className={`block ${toneClass[line.tone]}`}>
        {line.text}
      </span>
    ))}
  </pre>
)
