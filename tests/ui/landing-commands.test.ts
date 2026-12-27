/**
 * Proves the landing page advertises only commands and flags the real CLI
 * has. Every entry of `cliCommands`
 * is checked against the help document the `specemit` command tree produces
 * for that command path: the path must name real subcommands, every `-x` or
 * `--flag` token must be a declared flag or alias of that command (shared
 * root flags included), and a positional token is allowed only when the
 * command declares an argument. The help documents are captured through
 * effect/cli's public `CliOutput.Formatter` hook while running
 * `<path> --help`, so nothing generates or touches the disk. The CLI source is
 * imported here only; the docs app never depends on the CLI package.
 */
import * as BunServices from '@effect/platform-bun/BunServices'
import { describe, expect, test } from 'bun:test'
import * as Effect from 'effect/Effect'
import * as Layer from 'effect/Layer'
import { CliOutput, Command } from 'effect/cli'
import type { HelpDoc } from 'effect/cli/HelpDoc'
import { specemitCommand } from '../../packages/cli/src/commands/app'
import {
  cliCommands,
  commandReference,
  commandText,
} from '../../apps/docs/app/components/landing/cli-commands'
import { agentPrompt } from '../../apps/docs/app/components/landing/agent-prompt'

/**
 * The help document of one command path.
 * @param path - Subcommand names after `specemit`.
 * @returns The document effect/cli renders for `<path> --help`.
 */
const helpDoc = async (path: ReadonlyArray<string>): Promise<HelpDoc> => {
  const captured: Array<HelpDoc> = []
  const formatter: CliOutput.Formatter = {
    ...CliOutput.defaultFormatter(),
    formatHelpDoc: (doc) => {
      captured.push(doc)
      return ''
    },
  }
  await Effect.runPromise(
    Command.runWith(specemitCommand, { version: 'test' })([
      ...path,
      '--help',
    ]).pipe(
      Effect.provide(
        Layer.mergeAll(CliOutput.layer(formatter), BunServices.layer),
      ),
    ),
  )
  const doc = captured[0]
  if (!doc) throw new Error(`no help for "${path.join(' ')}"`)
  return doc
}

/**
 * Every spelling a command accepts for its flags, with whether it takes a value.
 * @param doc - The command's help document.
 * @returns `--name` and each alias as written (`-o`), mapped to `true` when the flag is not boolean.
 */
const flagSpellings = (doc: HelpDoc): Map<string, boolean> =>
  new Map(
    doc.flags.flatMap((flag) =>
      [`--${flag.name}`, ...flag.aliases].map(
        (spelling) => [spelling, flag.type !== 'boolean'] as const,
      ),
    ),
  )

/**
 * The subcommand names a help document lists.
 * @param doc - A parent command's help document.
 * @returns The names of its direct subcommands.
 */
const subcommandNames = (doc: HelpDoc): Array<string> =>
  (doc.subcommands ?? []).flatMap((group) =>
    group.commands.map((command) => command.name),
  )

describe('landing page commands', () => {
  test.each(Object.values(cliCommands))(
    '$id names real subcommands',
    async ({ path }) => {
      for (let depth = 0; depth < path.length; depth++)
        expect(subcommandNames(await helpDoc(path.slice(0, depth)))).toContain(
          path[depth] ?? '',
        )
    },
  )

  test.each(Object.values(cliCommands))(
    '$id uses only declared flags and arguments',
    async ({ path, args }) => {
      const doc = await helpDoc(path)
      const spellings = flagSpellings(doc)
      const positional: Array<string> = []
      for (let index = 0; index < args.length; index++) {
        const token = args[index] ?? ''
        if (!token.startsWith('-')) {
          positional.push(token)
          continue
        }
        expect([...spellings.keys()]).toContain(token)
        // A flag that takes a value consumes the next token.
        if (spellings.get(token)) index++
      }
      expect(positional.length).toBeLessThanOrEqual(doc.args?.length ?? 0)
      for (const token of args) expect(token).not.toContain(' ')
    },
  )

  test('the reference has a row for every command the CLI has', async () => {
    const shown = new Set(
      commandReference
        .flatMap((group) => group.entries)
        .map((entry) => cliCommands[entry.id].path.join(' ')),
    )
    for (const name of subcommandNames(await helpDoc([])))
      expect([...shown]).toContain(name)
  })

  test('the agent prompt runs only checked commands and never forces', () => {
    for (const id of ['agentInspect', 'agentDryRun', 'agentGenerate'] as const)
      expect(agentPrompt).toContain(commandText(cliCommands[id]))
    expect(agentPrompt.match(/npx specemit/g)).toHaveLength(3)
    expect(agentPrompt).toContain("Don't pass --force")
  })

  test('a command renders as one line to copy', () => {
    expect(commandText(cliCommands.start)).toBe('npx specemit')
    expect(commandText(cliCommands.sdk)).toBe('npx specemit sdk ./openapi.yaml')
  })

  test('a command or flag the CLI does not have is caught', async () => {
    const doc = await helpDoc(['sdk'])
    expect(flagSpellings(doc).has('--upload')).toBe(false)
    expect(subcommandNames(await helpDoc([]))).not.toContain('upload')
  })
})
