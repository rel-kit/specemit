/**
 * One `specemit` command with syntax colours: the subcommand, its flags, and
 * the values and paths each get their own. The parts come from the command's
 * own data, and the text content is exactly what the copy button copies.
 */
import type { CliCommand } from './cli-commands'

type Token = { kind: 'command' | 'flag' | 'value'; text: string }

const colors = {
  command: 'text-primary',
  flag: 'text-syntax-flag',
  value: 'text-syntax-value',
} as const satisfies Record<Token['kind'], string>

/** Groups a short flag with its value (`-t sdk`), so the pair wraps together. */
const groupTokens = (
  command: CliCommand,
): ReadonlyArray<ReadonlyArray<Token>> => {
  const groups: Array<Array<Token>> = command.path.map((text) => [
    { kind: 'command', text },
  ])
  for (const text of command.args) {
    const token: Token = { kind: text.startsWith('-') ? 'flag' : 'value', text }
    const last = groups.at(-1)
    if (token.kind === 'value' && last && /^-[a-z]$/.test(last[0]?.text ?? ''))
      last.push(token)
    else groups.push([token])
  }
  return groups
}

/**
 * Render a command, coloured.
 * @param props - The command from `cliCommands`.
 * @returns The same text as `commandText(command)`.
 */
export const CommandSyntax = ({ command }: { command: CliCommand }) => (
  <>
    npx specemit
    {groupTokens(command).map((group, index) => (
      <span key={index}>
        {' '}
        <span
          className={
            group[0]?.kind === 'flag' ? 'whitespace-nowrap' : undefined
          }
        >
          {group.map(({ kind, text }, position) => (
            <span key={position} className={colors[kind]}>
              {position > 0 ? ' ' : ''}
              {text}
            </span>
          ))}
        </span>
      </span>
    ))}
  </>
)
