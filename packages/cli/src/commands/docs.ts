/**
 * `specemit docs [spec]`: writes API documentation to `<out>/docs/reference/`
 * as a Fumadocs content folder: an overview, an SDK configuration page, one
 * MDX page per operation grouped by tag, and `meta.json` navigation. `--title`
 * resolves flag → `docs.title` in the config → the API title. Loading and
 * writing go through the shared `runTargets` flow.
 */
import * as Effect from 'effect/Effect'
import * as Option from 'effect/Option'
import { Command, Flag } from 'effect/cli'
import { DocsTarget } from '../targets'
import { commandContext } from './context'
import { specArgument } from './inspect'
import { runTargets } from './run-targets'
import { resolveDocsOptions } from './target-options'

/** `docs`-specific options. */
const docsFlags = {
  spec: specArgument,
  title: Flag.String('title').pipe(
    Flag.withDescription(
      'Title of the overview (default: the API title, or "docs.title" in the config)',
    ),
    Flag.optional,
  ),
}

/** `specemit docs`. */
export const docsCommand = Command.make(
  'docs',
  docsFlags,
  Effect.fn('cli.docs')(function* ({ spec, title }) {
    const context = yield* commandContext()
    const docs = yield* DocsTarget
    const options = resolveDocsOptions(
      { title: Option.getOrUndefined(title) },
      context.config,
    )
    yield* runTargets({
      command: 'docs',
      label: 'the documentation',
      spec,
      context,
      plan: (canonical) =>
        Effect.map(docs.plan(canonical, options), (plan) => [plan]),
    })
  }),
).pipe(
  Command.withDescription('Generate MDX API documentation for Fumadocs'),
  Command.withExamples([
    {
      command: 'specemit docs ./openapi.yaml -o ./generated',
      description: 'Pages and navigation in ./generated/docs',
    },
    {
      command: 'specemit docs ./openapi.yaml --title "Acme API"',
      description: 'With a custom title',
    },
  ]),
)
