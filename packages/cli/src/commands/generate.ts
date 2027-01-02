/**
 * `specemit generate [spec]`: loads the specification once, plans every
 * selected target concurrently from that one normalized document, and commits
 * all plans in one `OutputWriter` transaction with one manifest. Targets
 * (`-t/--target`, repeatable) resolve flag → `targets` in the config → a
 * multiselect in a terminal. A config file therefore drives the whole run with
 * no prompts; in a terminal with no config, `generate` (and the bare
 * `specemit`, see `app.ts`) asks for the input, targets and output folder,
 * asks the SDK package name, and offers to save the answers to
 * `specemit.config.ts`. Without a terminal a missing answer is exit 2.
 */
import * as Effect from 'effect/Effect'
import * as Option from 'effect/Option'
import { withFormatting } from '../targets/format-files'
import { Command, Flag } from 'effect/cli'
import type {
  SpecemitConfig,
  TargetNameValue,
} from '../services/config-file.types'
import { Reporter } from '../services/reporter.service'
import { SpecSource } from '../services/spec-source.service'
import { commandContext } from './context'
import type { CommandContext } from './context.types'
import {
  assertPlannable,
  generatableTargets,
  makePlanners,
  type Planners,
} from './generate.targets'
import {
  askPackageName,
  closing,
  offerToSave,
  resolveGenerateTargets,
} from './generate.prompts'
import { specArgument } from './inspect'
import { resolveLayoutOptions } from '../layout/layout-options'
import { resolveRunLayout } from '../layout/run-layout'
import type { LayoutInput } from '../layout/run-layout.types'
import { resolveInput, resolveOutDir } from './resolve'
import { resolveMcpOptions, resolveSdkOptions } from './target-options'
import { writePlans } from './write-plans'

/** Planning runs at most this many targets at once. */
const planConcurrency = 3

/**
 * Plan every selected target.
 * @param run - Layout, output folder and specification of the run.
 * @param targets - Selected targets, all plannable.
 * @param packageName - SDK package name answered interactively, if any.
 * @returns The plans, in target order; fails before planning when the layout cannot be written.
 */
export const planTargets = Effect.fn('cli.generate.plan')(function* (
  run: Omit<LayoutInput, 'mcp' | 'sdk'>,
  targets: ReadonlyArray<keyof Planners>,
  packageName: Option.Option<string>,
) {
  const { canonical, context } = run
  const { config, flags } = context
  const sdk = resolveSdkOptions(
    { packageName: Option.getOrUndefined(packageName) },
    config,
    flags.noFormat,
  )
  const mcp = resolveMcpOptions({}, config)
  const layoutOptions = yield* resolveLayoutOptions({ ...run, sdk, mcp })
  const planners = yield* makePlanners(config, sdk, layoutOptions)
  return yield* (yield* Reporter).task(
    `Generating ${targets.join(', ')}`,
    Effect.forEach(
      targets,
      (name) => planners[name](canonical, { verify: flags.verify }),
      { concurrency: planConcurrency },
    ).pipe(withFormatting(context.format)),
  )
})

/**
 * Run `generate`.
 * @param spec - The `<spec>` argument.
 * @param targetFlags - `--target` values.
 * @param context - Shared flags, config and load options, built by the caller (the root handler builds them from its input).
 * @returns Completion; fails like the commands it combines (usage 2, input 3, generation 1).
 */
export const generateRun = Effect.fn('cli.generate')(function* (
  spec: Option.Option<string>,
  targetFlags: ReadonlyArray<TargetNameValue>,
  context: CommandContext,
) {
  const reporter = yield* Reporter
  yield* reporter.intro('specemit generate')
  const input = yield* resolveInput(spec, context)
  const targets = yield* assertPlannable(
    yield* resolveGenerateTargets(targetFlags, context),
  )
  const outDir = yield* resolveOutDir(context)
  const layout = yield* resolveRunLayout(context, outDir, targets)
  const loaded = yield* reporter.task(
    'Validating specification',
    (yield* SpecSource).load(input, context.loadOptions),
  )
  const packageName = targets.includes('sdk')
    ? yield* askPackageName(loaded.canonical, context)
    : Option.none<string>()
  const plans = yield* planTargets(
    { layout, outDir, targets, context, canonical: loaded.canonical },
    targets,
    packageName,
  )
  const result = yield* writePlans(
    'generate',
    plans,
    loaded,
    context,
    outDir,
    layout,
  )
  const saved = result.dryRun
    ? Option.none<string>()
    : yield* offerToSave(
        savedAnswers(input, outDir, targets, packageName, context.config),
        context,
      )
  yield* reporter.outro(closing(result.dryRun, saved))
})

/**
 * The answers worth saving.
 * @param input - Specification reference.
 * @param outDir - Output folder.
 * @param targets - Selected targets.
 * @param packageName - SDK package name answered interactively, if any.
 * @param config - Loaded configuration, whose other blocks are kept.
 * @returns A config object without header values.
 */
const savedAnswers = (
  input: string,
  outDir: string,
  targets: ReadonlyArray<TargetNameValue>,
  packageName: Option.Option<string>,
  config: SpecemitConfig,
): SpecemitConfig => ({
  ...config,
  input,
  out: outDir,
  targets: [...targets],
  ...(Option.isSome(packageName)
    ? { sdk: { ...config.sdk, packageName: packageName.value } }
    : {}),
})

/** `specemit generate`. */
export const generateCommand = Command.make(
  'generate',
  {
    spec: specArgument,
    target: Flag.Literals('target', generatableTargets).pipe(
      Flag.withAlias('t'),
      Flag.withDescription(
        `Target to generate; repeatable: ${generatableTargets.join(', ')} (default: "targets" in the config, or asked)`,
      ),
      Flag.atLeast(0),
    ),
  },
  Effect.fn('cli.generate.command')(function* ({ spec, target }) {
    return yield* generateRun(spec, target, yield* commandContext())
  }),
).pipe(
  Command.withDescription('Generate several targets from one specification'),
  Command.withExamples([
    {
      command:
        'specemit generate ./openapi.json -t sdk -t postman -o ./generated',
      description: 'Generate an SDK and a Postman collection',
    },
    {
      command: 'specemit generate',
      description: 'Use specemit.config.ts, or ask in a terminal',
    },
  ]),
)
