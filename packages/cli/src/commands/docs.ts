/**
 * `specemit docs [spec]`: writes Blume-ready Markdown/MDX documentation to
 * `<out>/docs/` — an overview, an SDK setup page, an API Reference with one
 * page per tag and per operation, `meta.ts` navigation, and `blume.config.ts`
 * unless `--no-blume-config`. `--title` and `--base-path` resolve flag →
 * `docs` block in the config → default; an invalid base path is a usage error
 * (exit 2). Loading and writing go through the shared `runTargets` flow.
 */
import * as Effect from 'effect/Effect'
import * as Option from 'effect/Option'
import { Command, Flag } from 'effect/cli'
import { UsageError } from '../errors'
import { DocsTarget } from '../targets'
import { commandContext } from './context'
import { specArgument } from './inspect'
import { runTargets } from './run-targets'
import { resolveDocsOptions } from './target-options'

/** The base path shape `blume.config.ts` accepts: `/docs`, `/api/v2`. */
const basePathPattern = /^\/[A-Za-z0-9._~\-/]*[A-Za-z0-9._~-]$/

/** `docs`-specific options. */
const docsFlags = {
  spec: specArgument,
  title: Flag.String('title').pipe(
    Flag.withDescription(
      'Site and overview title (default: the API title, or "docs.title" in the config)',
    ),
    Flag.optional,
  ),
  basePath: Flag.String('base-path').pipe(
    Flag.withDescription(
      'Mount every page under this route, such as /docs (default: the site root)',
    ),
    Flag.optional,
  ),
  noBlumeConfig: Flag.Boolean('no-blume-config').pipe(
    Flag.withDescription(
      'Write the pages and meta.ts files only, without blume.config.ts (default: config written)',
    ),
    Flag.optional,
  ),
}

/**
 * Check a `--base-path` value.
 * @param value - The flag value, if passed.
 * @returns The value; `UsageError` (exit 2) when it is not a route such as `/docs`.
 */
const checkBasePath = (value: Option.Option<string>) =>
  Option.match(value, {
    onNone: () => Effect.succeed(undefined),
    onSome: (path) =>
      basePathPattern.test(path)
        ? Effect.succeed(path)
        : Effect.fail(
            new UsageError({
              detail: `--base-path must be a route such as /docs (got "${path}").`,
            }),
          ),
  })

/** `specemit docs`. */
export const docsCommand = Command.make(
  'docs',
  docsFlags,
  Effect.fn('cli.docs')(function* ({ spec, title, basePath, noBlumeConfig }) {
    const context = yield* commandContext()
    const docs = yield* DocsTarget
    const options = resolveDocsOptions(
      {
        title: Option.getOrUndefined(title),
        basePath: yield* checkBasePath(basePath),
        blumeConfig: Option.getOrUndefined(
          Option.map(noBlumeConfig, (off) => !off),
        ),
      },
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
  Command.withDescription(
    'Generate Blume-ready Markdown/MDX API documentation',
  ),
  Command.withExamples([
    {
      command: 'specemit docs ./openapi.yaml -o ./generated',
      description: 'Docs with blume.config.ts',
    },
    {
      command:
        'specemit docs ./openapi.yaml --base-path /docs --title "Acme API"',
      description: 'Mount under /docs with a custom title',
    },
    {
      command: 'specemit docs ./openapi.yaml --no-blume-config',
      description: 'Pages and navigation only',
    },
  ]),
)
