/**
 * The visible text of one command, or of the agent prompt. A long flag, or a
 * short flag with its value (`-t sdk`), never breaks when the line wraps
 * (browsers may break after a hyphen); everything else still wraps, so a long
 * path never widens the page. The text content is exactly the string the copy
 * button copies.
 */

/** Captures `--flag`, or `-f value`, so splitting keeps them as own parts. */
const unbreakable = /(-[a-z] \S+|--[a-z][a-z-]*)/

/**
 * Render text with its flags kept whole.
 * @param props - The exact text.
 * @returns The text, flags wrapped in no-wrap spans.
 */
export const CommandText = ({ text }: { text: string }) =>
  text.split(unbreakable).map((part, index) =>
    index % 2 === 1 ? (
      <span key={index} className="whitespace-nowrap">
        {part}
      </span>
    ) : (
      part
    ),
  )
