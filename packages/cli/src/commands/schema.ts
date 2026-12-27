/**
 * `specemit schema <file>`: converts a JSON Schema file to a Zod module, TypeScript
 * declarations, or both (`--to`, default `both`), using the same converter as
 * the hosted `/format-schema` route (`convertJsonSchema`). The result goes to
 * stdout, or to the file given with `-o`/`--out` (here `--out` names a file,
 * not the generated-output folder). This is not a generated target: it writes
 * no manifest and no `specemit/` folder. An unreadable file or a document that
 * is not a JSON object is a usage error (exit 2); a converter failure is exit 1.
 */
import * as Effect from 'effect/Effect'
import * as Option from 'effect/Option'
import * as Schema from 'effect/Schema'
import { Argument, Command, Flag } from 'effect/cli'
import { convertJsonSchema } from '@specemit/sdk-generator-shared/json-schema-conversion'
import { TargetFailed, UsageError } from '../errors'
import { readTextFile, writeTextFile } from '../services/file-io'
import { Prompter } from '../services/prompter.service'
import { Reporter } from '../services/reporter.service'
import { commandContext } from './context'

/** The `<schema>` argument. */
const schemaArgument = Argument.String('schema').pipe(
  Argument.withDescription('JSON Schema file to convert'),
  Argument.optional,
)

/** Which output a run produces. */
const outputKinds = ['zod', 'typescript', 'both'] as const

/** A JSON object read from text. */
const JsonObjectFromText = Schema.fromJsonString(
  Schema.Record(Schema.String, Schema.Json),
)

/**
 * Parse the file's text as one JSON object.
 * @param file - Path for messages.
 * @param text - File contents.
 * @returns The object; `UsageError` when the text is not a JSON object.
 */
const parseSchema = (file: string, text: string) =>
  Schema.decodeUnknownEffect(JsonObjectFromText)(text).pipe(
    Effect.mapError(
      () =>
        new UsageError({
          detail: `${file} is not a JSON Schema object (valid JSON with an object at the top).`,
        }),
    ),
  )

/**
 * Pick the text for an output kind.
 * @param kind - `zod`, `typescript` or `both`.
 * @param converted - Both conversions from the shared converter.
 * @returns The Zod module, the declarations, or the Zod module followed by the declarations.
 */
const outputFor = (
  kind: (typeof outputKinds)[number],
  converted: { readonly zod: string; readonly ts: string },
): string => {
  switch (kind) {
    case 'zod':
      return converted.zod
    case 'typescript':
      return converted.ts
    case 'both':
      return `${converted.zod}\n${converted.ts}`
  }
}

/** `specemit schema`. */
export const schemaCommand = Command.make(
  'schema',
  {
    schema: schemaArgument,
    to: Flag.Literals('to', outputKinds).pipe(
      Flag.withDescription('Output: zod, typescript or both (default: both)'),
      Flag.optional,
    ),
  },
  Effect.fn('cli.schema')(function* ({ schema, to }) {
    const context = yield* commandContext()
    const reporter = yield* Reporter
    const file = yield* Option.match(schema, {
      onSome: Effect.succeed,
      onNone: () =>
        Effect.flatMap(Prompter, (prompter) =>
          prompter.text({
            id: 'schema',
            label: 'JSON Schema file',
            flag: '<schema>',
            message: 'Which JSON Schema file should be converted?',
            placeholder: './user.schema.json',
          }),
        ),
    })
    const kind = Option.getOrElse(to, () => 'both' as const)
    const document = yield* parseSchema(
      file,
      yield* readTextFile(file, '<schema>'),
    )
    const converted = yield* convertJsonSchema(document).pipe(
      Effect.mapError(
        (error) =>
          new TargetFailed({
            target: 'schema',
            phase: error.target,
            detail: error.cause.message,
            diagnostics: [],
          }),
      ),
    )
    const content = outputFor(kind, converted)
    const out = Option.getOrUndefined(context.flags.out)
    const dryRun = context.flags.dryRun
    if (out !== undefined && !dryRun) yield* writeTextFile(out, content)
    yield* reporter.result({
      command: 'schema',
      lines:
        out === undefined
          ? [content.trimEnd()]
          : [`${dryRun ? 'Would write' : 'Wrote'} ${out}`],
      data: { to: kind, out: out ?? null, dryRun, content },
    })
  }),
).pipe(
  Command.withDescription(
    'Convert a JSON Schema file to Zod and/or TypeScript types',
  ),
  Command.withExamples([
    {
      command: 'specemit schema ./user.schema.json --to zod',
      description: 'Print a Zod schema',
    },
    {
      command:
        'specemit schema ./user.schema.json --to typescript -o ./user.ts',
      description: 'Write TypeScript types to a file',
    },
  ]),
)
