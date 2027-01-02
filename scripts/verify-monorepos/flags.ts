/**
 * Parses the command line of `bun run test:monorepos`. Every flag is known or
 * refused before anything is built; `usage` is the text `--help` prints.
 */
import * as Effect from 'effect/Effect'
import { FlagsInvalid } from '../validate-real-world/validate.errors'
import { kindNames, kinds } from './kinds'
import type { MonorepoKind } from './kinds.types'

/** Printed by `--help`. */
export const usage = `Usage: bun run test:monorepos [flags]

Sets Specemit up with \`specemit init\` in a new monorepo of each kind, then
runs the project's own commands, an app that uses the SDK and the MCP server.
Needs network access. Everything is removed at the end.

  --only <kind>  Run one kind:
                 ${kindNames.join(', ')}
  --help         Print this text`

/**
 * Read which kinds to run.
 * @param argv - Arguments after the script name.
 * @returns The kinds in their order; `FlagsInvalid` for an unknown flag or kind.
 */
export const selectedKinds = Effect.fn('Monorepos.selectedKinds')(function* (
  argv: ReadonlyArray<string>,
) {
  const [flag, name, ...rest] = argv
  if (flag === undefined) return kinds
  if (flag !== '--only' || rest.length > 0)
    return yield* new FlagsInvalid({
      flag: flag === '--only' ? rest[0] ?? '' : flag,
      detail: 'unknown flag',
    })
  const kind: MonorepoKind | undefined = kinds.find(
    (candidate) => candidate.name === name,
  )
  if (kind === undefined)
    return yield* new FlagsInvalid({
      flag,
      detail: `needs one of ${kindNames.join(', ')}`,
    })
  return [kind]
})
