/**
 * The flow every single-target command shares: resolve the input and output
 * folder and the layout, load the specification once, plan the target, and commit the plan
 * with one manifest. The command supplies the `plan` callback, so the option
 * resolution and the target stay in the command and this file owns only the
 * order of steps, progress messages and the closing line.
 */
import * as Effect from 'effect/Effect'
import { Reporter } from '../services/reporter.service'
import { withFormatting } from '../targets/format-files'
import { SpecSource } from '../services/spec-source.service'
import { resolveLayoutOptions } from '../layout/layout-options'
import { resolveRunLayout } from '../layout/run-layout'
import { resolveInput, resolveOutDir } from './resolve'
import type { RunTargetsInput } from './run-targets.types'
import { resolveMcpOptions, resolveSdkOptions } from './target-options'
import { writePlans } from './write-plans'
export type * from './run-targets.types'

/**
 * Load, plan and write one target.
 * @param input - Command name, label, `<spec>` argument, context and the `plan` callback.
 * @returns The commit result; fails like `SpecSource.load`, the target, and `OutputWriter.commit`.
 */
export const runTargets = Effect.fn('cli.runTargets')(function* (
  input: RunTargetsInput,
) {
  const reporter = yield* Reporter
  const specSource = yield* SpecSource
  yield* reporter.intro(`specemit ${input.command}`)
  const reference = yield* resolveInput(input.spec, input.context)
  const { context, targets } = input
  const outDir = yield* resolveOutDir(context)
  const layout = yield* resolveRunLayout(context, outDir, targets)
  const loaded = yield* reporter.task(
    'Validating specification',
    specSource.load(reference, input.context.loadOptions),
  )
  const layoutOptions = yield* resolveLayoutOptions({
    layout,
    outDir,
    targets,
    context,
    canonical: loaded.canonical,
    sdk:
      input.sdk ??
      resolveSdkOptions({}, context.config, context.flags.noFormat),
    mcp: input.mcp ?? resolveMcpOptions({}, context.config),
  })
  const plans = yield* reporter.task(
    `Generating ${input.label}`,
    input
      .plan(loaded.canonical, { verify: context.flags.verify }, layoutOptions)
      .pipe(withFormatting(context.format)),
  )
  const result = yield* writePlans(
    input.command,
    plans,
    loaded,
    context,
    outDir,
    layout,
  )
  yield* reporter.outro(result.dryRun ? 'Dry run complete.' : 'Done.')
  return result
})
