/**
 * `specemit inspect [spec]`: loads, bundles and validates a specification and
 * reports its title, version, source format, operation, schema and webhook
 * counts and diagnostics, without writing anything. The input resolves from the
 * argument, then `input` in the config, then a prompt. Invalid or unreachable
 * input exits 3 through `SpecSource`.
 */
import * as Effect from 'effect/Effect'
import { Argument, Command } from 'effect/cli'
import type { JsonRecord } from '../json.types'
import { Reporter } from '../services/reporter.service'
import { SpecSource } from '../services/spec-source.service'
import type { LoadedSpec } from '../services/spec-source.types'
import { commandContext } from './context'
import { resolveInput } from './resolve'

/** The `<spec>` argument shared by commands that read a specification. */
export const specArgument = Argument.String('spec').pipe(
  Argument.withDescription(
    'Specification file, http(s) URL, or - for stdin (default: "input" in the config)',
  ),
  Argument.optional,
)

/**
 * Summarize a loaded specification.
 * @param spec - Loaded specification.
 * @returns Machine-readable facts for `--json`.
 */
const describeSpec = (spec: LoadedSpec): JsonRecord => {
  const info = spec.canonical.document.info
  const field = (key: string) =>
    info !== null && typeof info === 'object' && key in info
      ? String(Reflect.get(info, key))
      : ''
  return {
    source: { kind: spec.origin.kind, location: spec.origin.display },
    title: field('title'),
    version: field('version'),
    sourceFormat: spec.canonical.sourceFormat,
    sourceVersion: spec.canonical.sourceVersion,
    openapiVersion: String(spec.canonical.document.openapi ?? ''),
    operations: spec.canonical.operations.length,
    schemas: spec.canonical.schemaCount,
    webhooks: spec.canonical.webhookCount,
    rawSha256: spec.rawSha256,
    canonicalSha256: spec.canonical.canonicalSha256,
    diagnostics: spec.canonical.diagnostics.map((d) => ({
      code: d.code,
      severity: d.severity,
      message: d.message,
      pointer: d.pointer ?? null,
    })),
  }
}

/**
 * Render the summary as lines.
 * @param data - Output of `describeSpec`.
 * @param spec - Loaded specification.
 * @returns Human-readable lines.
 */
const describeLines = (
  data: JsonRecord,
  spec: LoadedSpec,
): ReadonlyArray<string> => [
  `${data.title} ${data.version}`,
  `Source: ${spec.origin.display} (${spec.canonical.sourceFormat} ${spec.canonical.sourceVersion})`,
  `Operations: ${spec.canonical.operations.length}`,
  `Schemas: ${spec.canonical.schemaCount}`,
  `Webhooks: ${spec.canonical.webhookCount}`,
  `Diagnostics: ${spec.canonical.diagnostics.length}`,
  ...spec.canonical.diagnostics.map(
    (d) =>
      `  - [${d.severity}] ${d.code}${d.pointer ? ` at ${d.pointer}` : ''}: ${d.message}`,
  ),
]

/** `specemit inspect`. */
export const inspectCommand = Command.make(
  'inspect',
  { spec: specArgument },
  Effect.fn('cli.inspect')(function* ({ spec }) {
    const context = yield* commandContext()
    const reporter = yield* Reporter
    const specSource = yield* SpecSource
    yield* reporter.intro('specemit inspect')
    const input = yield* resolveInput(spec, context)
    const loaded = yield* reporter.task(
      'Validating specification',
      specSource.load(input, context.loadOptions),
    )
    const data = describeSpec(loaded)
    yield* reporter.result({
      command: 'inspect',
      lines: describeLines(data, loaded),
      data,
    })
    yield* reporter.outro('Specification is valid.')
  }),
).pipe(
  Command.withDescription(
    'Validate a specification and report its title, version, operations and diagnostics',
  ),
  Command.withExamples([
    {
      command: 'specemit inspect ./openapi.yaml',
      description: 'Inspect a local file',
    },
    {
      command: 'cat openapi.json | specemit inspect -',
      description: 'Inspect stdin',
    },
  ]),
)
