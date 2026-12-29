/**
 * Parses the command line of `bun run test:real-world` into `RunFlags`. The
 * parser is deliberately small and strict: every flag is listed in one of two
 * tables, an unknown flag or a missing or malformed value fails with
 * `FlagsInvalid` before anything runs, and nothing is read from the
 * environment. `RunSettings` calls `parseFlags` once at startup; `usage` is the
 * text `--help` prints.
 */
import * as Effect from 'effect/Effect'
import * as Schema from 'effect/Schema'
import { Group } from './corpus.schemas'
import type { RunFlags, SwitchFlag, ValueFlag } from './flags.types'
import { FlagsInvalid } from './validate.errors'
export type * from './flags.types'

/** The folder results go to unless `--out` names another; gitignored. */
const defaultOut = 'auto-generated/real-world'

/** What a run does when no flag is given. */
export const defaultFlags: RunFlags = {
  only: undefined,
  group: undefined,
  skipHeavy: false,
  smoke: true,
  offline: false,
  out: defaultOut,
  timeoutSeconds: 600,
  json: false,
  help: false,
}

/** Printed by `--help`. */
export const usage = `Usage: bun run test:real-world [flags]

  --only <regex>      Run the entries whose name matches the regular expression
  --group <name>      Run one section: ksa, world or postman
  --skip-heavy        Leave out the entries marked heavy in corpus.json
  --no-smoke          Do not make the live smoke calls
  --offline           Use cached inputs only; download nothing
  --out <dir>         Results folder (default: ${defaultOut})
  --timeout <seconds> Time limit of one CLI step (default: ${defaultFlags.timeoutSeconds})
  --json              Print the full report as JSON on stdout
  --help              Print this text`

/** Flags that take no value. */
const switches: Readonly<Record<string, SwitchFlag>> = {
  '--skip-heavy': (flags) => ({ ...flags, skipHeavy: true }),
  '--no-smoke': (flags) => ({ ...flags, smoke: false }),
  '--offline': (flags) => ({ ...flags, offline: true }),
  '--json': (flags) => ({ ...flags, json: true }),
  '--help': (flags) => ({ ...flags, help: true }),
  '-h': (flags) => ({ ...flags, help: true }),
}

/**
 * Accept `--only` when its value compiles as a regular expression.
 * @param flags - The flags so far.
 * @param value - The expression source.
 * @returns The flags with `only` set; `FlagsInvalid` for a malformed expression.
 */
const only: ValueFlag = (flags, value) =>
  Effect.try({
    try: () => new RegExp(value).source,
    catch: () =>
      new FlagsInvalid({
        flag: '--only',
        detail: `"${value}" is not a regular expression`,
      }),
  }).pipe(Effect.map(() => ({ ...flags, only: value })))

/**
 * Accept `--group` when its value names a corpus section.
 * @param flags - The flags so far.
 * @param value - The section name.
 * @returns The flags with `group` set; `FlagsInvalid` otherwise.
 */
const group: ValueFlag = (flags, value) =>
  Schema.decodeUnknownEffect(Group)(value).pipe(
    Effect.map((name) => ({ ...flags, group: name })),
    Effect.mapError(
      () =>
        new FlagsInvalid({
          flag: '--group',
          detail: `"${value}" is not ksa, world or postman`,
        }),
    ),
  )

/**
 * Accept `--timeout` when its value is a whole number of seconds above zero.
 * @param flags - The flags so far.
 * @param value - The seconds as typed.
 * @returns The flags with `timeoutSeconds` set; `FlagsInvalid` otherwise.
 */
const timeout: ValueFlag = (flags, value) =>
  /^[1-9]\d*$/.test(value)
    ? Effect.succeed({ ...flags, timeoutSeconds: Number(value) })
    : Effect.fail(
        new FlagsInvalid({
          flag: '--timeout',
          detail: `"${value}" is not a whole number of seconds above zero`,
        }),
      )

/** Flags that consume the next argument. */
const valued: Readonly<Record<string, ValueFlag>> = {
  '--only': only,
  '--group': group,
  '--timeout': timeout,
  '--out': (flags, value) => Effect.succeed({ ...flags, out: value }),
}

/**
 * Decode the arguments after the script name.
 * @param argv - The arguments as typed, flags and their values in order.
 * @returns The flags, defaults filled in; fails with `FlagsInvalid` on the first bad argument.
 */
export const parseFlags = Effect.fn('RealWorld.parseFlags')(function* (
  argv: ReadonlyArray<string>,
) {
  let flags = defaultFlags
  let index = 0
  while (index < argv.length) {
    const name = argv[index] ?? ''
    const toggle = switches[name]
    if (toggle !== undefined) {
      flags = toggle(flags)
      index += 1
      continue
    }
    const assign = valued[name]
    if (assign === undefined)
      return yield* new FlagsInvalid({ flag: name, detail: 'unknown flag' })
    const value = argv[index + 1]
    if (value === undefined)
      return yield* new FlagsInvalid({ flag: name, detail: 'needs a value' })
    flags = yield* assign(flags, value)
    index += 2
  }
  return flags
})
