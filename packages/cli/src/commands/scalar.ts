/**
 * `specemit scalar [spec]`: generates the offline Scalar API reference into
 * `<out>/scalar/`. `--no-server` leaves out the Bun `server.ts`; the viewer
 * files are static and open without it. The default (server included) comes
 * from the `scalar.server` config key.
 */
import * as Effect from 'effect/Effect'
import * as Option from 'effect/Option'
import { Command, Flag } from 'effect/cli'
import { ScalarTarget } from '../targets'
import { commandContext } from './context'
import { specArgument } from './inspect'
import { runTargets } from './run-targets'
import { resolveScalarOptions } from './target-options'

/** `scalar`-specific options. */
const scalarFlags = {
  spec: specArgument,
  noServer: Flag.Boolean('no-server').pipe(
    Flag.withDescription(
      'Leave out server.ts; the viewer is static files (default: server included)',
    ),
    Flag.optional,
  ),
}

/** `specemit scalar`. */
export const scalarCommand = Command.make(
  'scalar',
  scalarFlags,
  Effect.fn('cli.scalar')(function* ({ spec, noServer }) {
    const context = yield* commandContext()
    const scalar = yield* ScalarTarget
    const options = resolveScalarOptions(
      { server: Option.getOrUndefined(Option.map(noServer, (off) => !off)) },
      context.config,
    )
    yield* runTargets({
      command: 'scalar',
      targets: ['scalar'],
      label: 'the Scalar reference',
      spec,
      context,
      plan: (canonical, run, layout) =>
        Effect.map(
          scalar.plan(canonical, { ...options, ...layout.scalar }, run),
          (plan) => [plan],
        ),
    })
  }),
).pipe(
  Command.withDescription('Generate an offline Scalar API reference'),
  Command.withExamples([
    {
      command: 'specemit scalar ./openapi.json --no-server',
      description: 'Static viewer files only',
    },
  ]),
)
