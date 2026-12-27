/**
 * `specemit preview [dir]`: serves one view-only Blume site for everything in
 * an output folder — Docs and API Reference from `docs/`, then SDK, Scalar,
 * MCP and Postman/OpenAPI views for the targets the manifest lists. The
 * folder comes from the argument, `--out`, `out` in the config, then
 * `./specemit`; no manifest there is a usage error naming the folder and how
 * to generate (exit 2). Blume is found from the project and installed only
 * with `--install`. `--build <dir>` writes the static site instead of serving.
 * The output folder is only read; the site lives in `.specemit/preview/`.
 */
import * as Effect from 'effect/Effect'
import * as FileSystem from 'effect/FileSystem'
import * as Option from 'effect/Option'
import * as Path from 'effect/Path'
import { Argument, Command, Flag } from 'effect/cli'
import { UsageError } from '../errors'
import { manifestFileName, readManifest } from '../manifest/manifest'
import { PreviewSite } from '../preview/preview-site.service'
import { Reporter } from '../services/reporter.service'
import { WorkingDirectory } from '../services/working-directory'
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
    Flag.withDescription('Port for the preview server (default: 4400)'),
    Flag.withDefault(4400),
  ),
  open: Flag.Boolean('open').pipe(
    Flag.withDescription('Open the preview in a browser'),
    Flag.withDefault(false),
  ),
  install: Flag.Boolean('install').pipe(
    Flag.withDescription(
      'Install Blume as a dev dependency first when it is missing (never done otherwise)',
    ),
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
 * The output folder relative to the project, as pages show it.
 * @param path - Platform path service.
 * @param cwd - Working directory.
 * @param outDir - Absolute output folder.
 * @returns `./<folder>` with `/` separators (a `..` path as it is, `.` for the project itself); never an absolute path.
 */
const projectPath = (path: Path.Path, cwd: string, outDir: string): string => {
  const relative = path.relative(cwd, outDir).split(path.sep).join('/')
  if (relative === '') return '.'
  return relative.startsWith('..') ? relative : `./${relative}`
}

/**
 * Find the output folder and its manifest.
 * @param dir - The `[dir]` argument.
 * @param context - Command context with `--out` and the config.
 * @returns The folder (relative to the project and absolute) and the manifest; `UsageError` (exit 2) when there is no manifest.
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
  return {
    display: projectPath(path, cwd, outDir),
    outDir,
    manifest: manifest.value,
    root: path.join(cwd, '.specemit', 'preview'),
  }
})

/** `specemit preview`. */
export const previewCommand = Command.make(
  'preview',
  previewFlags,
  Effect.fn('cli.preview')(function* ({ dir, port, open, install, build }) {
    const context = yield* commandContext()
    const reporter = yield* Reporter
    const preview = yield* PreviewSite
    if (port < 1 || port > 65535)
      return yield* new UsageError({
        detail: `--port must be between 1 and 65535 (got ${port}).`,
      })
    yield* reporter.intro('specemit preview')
    const output = yield* locateOutput(dir, context)
    // Check for Blume before composing, so a missing engine leaves the project untouched.
    const engine = yield* preview.engine(install)
    const site = yield* reporter.task(
      'Composing the preview',
      preview.compose({
        outDir: output.outDir,
        outDisplay: output.display,
        manifest: output.manifest,
        root: output.root,
      }),
    )
    const views = site.tabs.map((tab) => tab.label)
    if (Option.isSome(build)) {
      const destination = (yield* Path.Path).resolve(
        yield* WorkingDirectory,
        build.value,
      )
      yield* reporter.task(
        'Building the static site',
        preview.build(site, engine, destination, context.flags.force),
      )
      yield* reporter.result({
        command: 'preview',
        lines: [`Built ${build.value} (${views.join(', ')})`],
        data: { built: build.value, views },
      })
      return yield* reporter.outro('Done.')
    }
    const url = `http://localhost:${port}`
    yield* reporter.result({
      command: 'preview',
      lines: [
        `Preview: ${url}`,
        `Views: ${views.join(', ')}`,
        'Press Ctrl+C to stop.',
      ],
      data: { url, views },
    })
    yield* preview.serve(site, engine, { port, open })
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
