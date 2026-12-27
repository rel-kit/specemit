/**
 * Renders the transcribed Clack session from `cli-session.ts` the way Clack
 * draws it: one vertical rail from the intro to the outro, a green diamond on
 * each finished step with its answer under it, and the result note in a box.
 * The rail, corners and diamonds are CSS borders, not box-drawing characters,
 * so they line up in any font and screen readers hear only the words. Lines
 * wrap inside the block instead of widening the page.
 */
import type { SessionItem } from './cli-session'
import { cliSession } from './cli-session'

/** A finished step's diamond, centred on the rail. */
const Diamond = () => (
  <span
    aria-hidden="true"
    className="absolute left-[2px] top-[6px] size-[7px] rotate-45 border border-primary bg-background"
  />
)

/**
 * One item on the rail.
 * @param props - The session item.
 * @returns Its list entry.
 */
const SessionEntry = ({ item }: { item: SessionItem }) => {
  if (item.kind === 'intro' || item.kind === 'outro')
    return (
      <li className="relative pl-6 text-foreground">
        <span
          aria-hidden="true"
          className={`absolute left-[5px] w-2 border-l border-muted-foreground/60 ${
            item.kind === 'intro'
              ? 'top-[10px] h-2 border-t'
              : 'top-0 h-[10px] border-b'
          }`}
        />
        {item.text}
      </li>
    )
  if (item.kind === 'note')
    return (
      <li className="relative pl-6">
        <Diamond />
        <span className="text-foreground">{item.title}</span>
        <span className="mt-1 block whitespace-pre-wrap border border-border px-3 py-2 [overflow-wrap:anywhere]">
          {item.lines.map((line) => (
            <span
              key={line.text}
              className={`block ${line.tone === 'strong' ? 'text-foreground' : 'text-muted-foreground'}`}
            >
              {line.text}
            </span>
          ))}
        </span>
      </li>
    )
  return (
    <li className="relative pl-6">
      <Diamond />
      <span className="block text-foreground">{item.text}</span>
      {item.answer ? (
        <span className="block text-muted-foreground">{item.answer}</span>
      ) : null}
    </li>
  )
}

/**
 * The whole session on its rail.
 * @returns An ordered list of the session's steps.
 */
export const SessionTranscript = () => (
  <ol
    aria-label="Example session"
    className="relative grid gap-4 font-mono before:absolute before:bottom-[10px] before:left-[5px] before:top-[10px] before:border-l before:border-muted-foreground/60 before:content-[''] text-[12.5px] leading-5 [overflow-wrap:anywhere] sm:text-[13px]"
  >
    {cliSession.map((item, index) => (
      <SessionEntry key={index} item={item} />
    ))}
  </ol>
)
