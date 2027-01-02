/**
 * `specemit sdk [spec]`: generates the SDK into `<out>/sdk/`. Options resolve
 * flag → `sdk` block in the config → default (`fetch`, `typescript`, no tests,
 * formatted with the built-in Prettier, methods grouped by path, package name derived from the API
 * title).
 */
import * as Effect from 'effect/Effect'
import * as Option from 'effect/Option'
import { Command, Flag } from 'effect/cli'
import { SdkTarget } from '../targets'
import { SdkClient, SdkFormat, SdkLanguage } from '../targets/sdk.schemas'
import { commandContext } from './context'
import { groupByFlag } from './group-by.flag'
import { specArgument } from './inspect'
import { runTargets } from './run-targets'
import { resolveSdkOptions } from './target-options'

/** Literal values of a schema as the array `Flag.Literals` takes. */
const clients = SdkClient.literals
const languages = SdkLanguage.literals
const formats = SdkFormat.literals

/** `sdk`-specific options. */
const sdkFlags = {
  spec: specArgument,
  client: Flag.Literals('client', clients).pipe(
    Flag.withDescription(
      'HTTP client (default: fetch, or "sdk.client" in the config)',
    ),
    Flag.optional,
  ),
  language: Flag.Literals('language', languages).pipe(
    Flag.withDescription('Output language (default: typescript)'),
    Flag.optional,
  ),
  packageName: Flag.String('package-name').pipe(
    Flag.withDescription(
      'Name in the SDK package.json (default: derived from the API title)',
    ),
    Flag.optional,
  ),
  tests: Flag.Boolean('tests').pipe(
    Flag.withDescription('Include generated tests (default: off)'),
    Flag.optional,
  ),
  format: Flag.Literals('format', formats).pipe(
    Flag.withDescription(
      'Formatter for the SDK files: prettier (built in, fixed options), biome (your installed biome) or none; a value given here wins over "format": false in the config, and --no-format wins over it (default: prettier)',
    ),
    Flag.optional,
  ),
  groupBy: groupByFlag,
}

/** `specemit sdk`. */
export const sdkCommand = Command.make(
  'sdk',
  sdkFlags,
  Effect.fn('cli.sdk')(function* (flags) {
    const context = yield* commandContext()
    const sdk = yield* SdkTarget
    const options = resolveSdkOptions(
      {
        client: Option.getOrUndefined(flags.client),
        language: Option.getOrUndefined(flags.language),
        packageName: Option.getOrUndefined(flags.packageName),
        tests: Option.getOrUndefined(flags.tests),
        format: Option.getOrUndefined(flags.format),
        groupBy: Option.getOrUndefined(flags.groupBy),
      },
      context.config,
      context.flags.noFormat,
    )
    yield* runTargets({
      command: 'sdk',
      targets: ['sdk'],
      label: 'the SDK',
      spec: flags.spec,
      context,
      sdk: options,
      plan: (canonical, run, layout) =>
        Effect.map(
          sdk.plan(canonical, { ...options, ...layout.sdk }, run),
          (plan) => [plan],
        ),
    })
  }),
).pipe(
  Command.withDescription('Generate a TypeScript SDK client'),
  Command.withExamples([
    {
      command: 'specemit sdk ./openapi.json --client axios --tests',
      description: 'Generate an axios SDK with tests',
    },
    {
      command: 'specemit sdk ./openapi.json --group-by tag',
      description: 'Group methods by tag: sdk.<tag>.<method>',
    },
  ]),
)
