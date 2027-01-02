/**
 * `specemit preview [dir]`: serves one view-only site for everything in an
 * output folder: Docs and API Reference from `docs/`, then Scalar, MCP and
 * Postman (or OpenAPI) for the targets the manifest lists. The folder comes
 * from the argument, `--out`, `out` in the config, then `./specemit`; no
 * manifest there is a usage error naming the folder and how to generate
 * (exit 2). In the monorepo layout the MCP package at `mcp.out` joins the site.
 * Reloading the page shows the files as they are on disk. `--build
 * <dir>` writes the static site instead of serving. The output folder is only
 * read.
 */
import * as Effect from 'effect/Effect'
import * as FileSystem from 'effect/FileSystem'
import * as Option from 'effect/Option'
import * as Path from 'effect/Path'
import { Argument, Command, Flag } from 'effect/cli'
import { UsageError } from '../errors'
import { manifestFileName, readManifest } from '../manifest/manifest'
import { withPackages } from '../preview/preview.packages'
import { projectPath } from '../preview/preview.paths'
import { PreviewSite } from '../preview/preview-site.service'
import { Reporter } from '../services/reporter.service'
import { WorkingDirectory } from '../services/working-directory'
import { Workspace } from '../services/workspace.service'
import { commandContext } from './context'
import type { CommandContext } from './context.types'
import { defaultOutDir } from './resolve'

/** `preview`-specific options. */
const previewFlags = {
  dir: Argument.String('dir').pipe(
    Argument.withDescription(
      'Output folder holding specemit.manifest.json (default: --out, "out" in the config, then ./specemit)',
    ),
    Argument.optional,
  ),
  port: Flag.Int('port').pipe(
    Flag.withDescription(
      'Port for the preview server; 0 picks a free one (default: 4400)',
    ),
    Flag.withDefault(4400),
  ),
  open: Flag.Boolean('open').pipe(
    Flag.withDescription('Open the preview in a browser'),
    Flag.withDefault(false),
  ),
  build: Flag.String('build').pipe(
    Flag.withDescription(
      'Write the site as static files to this folder instead of serving it',
    ),
    Flag.optional,
  ),
}

/**
 * Find the output folder and its manifest.
 * @param dir - The `[dir]` argument.
 * @param context - Command context with `--out` and the config.
 * @returns What the preview is composed from; `UsageError` (exit 2) when there is no manifest.
 */
const locateOutput = Effect.fn('cli.preview.locate')(function* (
  dir: Option.Option<string>,
  context: CommandContext,
) {
  const fs = yield* FileSystem.FileSystem
  const path = yield* Path.Path
  const cwd = yield* WorkingDirectory
  const display = Option.getOrElse(
    Option.orElse(
      Option.orElse(dir, () => context.flags.out),
      () => Option.fromNullishOr(context.config.out),
    ),
    () => defaultOutDir,
  )
  const outDir = path.resolve(cwd, display)
  const manifest = yield* readManifest(
    fs,
    path.join(outDir, manifestFileName),
    path.join(display, manifestFileName),
  )
  if (Option.isNone(manifest))
    return yield* new UsageError({
      detail: `Nothing to preview: no ${manifestFileName} in ${outDir}. Generate output first with \`specemit generate <spec> -o ${display}\`, or pass the folder: \`specemit preview <dir>\`.`,
    })
  const { out, mcp } = context.config
  // `mcp.out` belongs to the configured output, not to another folder named on the command line.
  const configured =
    Option.isNone(dir) ||
    (out !== undefined && path.resolve(cwd, out) === outDir)
  return yield* withPackages(
    { fs, path },
    {
      outDisplay: projectPath(path, cwd, outDir),
      outDir,
      manifest: manifest.value,
    },
    configured ? mcp?.out : undefined,
  )
})

/** `specemit preview`. */
export const previewCommand = Command.make(
  'preview',
  previewFlags,
  Effect.fn('cli.preview')(function* ({ dir, port, open, build }) {
    const context = yield* commandContext()
    const reporter = yield* Reporter
    const preview = yield* PreviewSite
    if (port < 0 || port > 65535)
      return yield* new UsageError({
        detail: `--port must be between 0 and 65535 (got ${port}).`,
      })
    yield* reporter.intro('specemit preview')
    const platform = yield* Effect.context<
      FileSystem.FileSystem | Path.Path | Workspace
    >()
    const compose = locateOutput(dir, context).pipe(
      Effect.flatMap((input) => preview.compose(input)),
      Effect.provide(platform),
    )
    const site = yield* reporter.task('Composing the preview', compose)
    const { views } = site
    if (Option.isSome(build)) {
      const destination = (yield* Path.Path).resolve(
        yield* WorkingDirectory,
        build.value,
      )
      yield* preview.build(site, { destination, force: context.flags.force })
      yield* reporter.result({
        command: 'preview',
        lines: [`Built ${build.value} (${views.join(', ')})`],
        data: { built: build.value, views },
      })
      return yield* reporter.outro('Done.')
    }
    yield* preview.serve(site, {
      port,
      open,
      recompose: compose,
      onReady: (url) =>
        reporter.result({
          command: 'preview',
          lines: [
            `Preview: ${url}`,
            `Views: ${views.join(', ')}`,
            'Reload the page to see changes. Press Ctrl+C to stop.',
          ],
          data: { url, views },
        }),
    })
  }),
).pipe(
  Command.withDescription(
    'Serve one view-only site for every generated target',
  ),
  Command.withExamples([
    {
      command: 'specemit preview',
      description:
        'Preview ./specemit (or the config output folder) at http://localhost:4400',
    },
    {
      command: 'specemit preview ./generated --port 5000 --open',
      description: 'Another folder and port',
    },
    {
      command: 'specemit preview --build ./site',
      description: 'Static site for any file server',
    },
  ]),
)
