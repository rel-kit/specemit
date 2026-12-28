/**
 * Spec for `PreviewSite` failures the command line cannot produce on demand: a
 * build whose folder changes while it is checked, a site that cannot be
 * recorded, page loads that crash or are interrupted, and a machine that
 * cannot open a browser.
 */
import { expect, it } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import * as PlatformError from 'effect/PlatformError'
import { PreviewSite } from '../../src/preview/preview-site.service'
import type { ComposedSite } from '../../src/preview/preview.types'
import { WorkingDirectory } from '../../src/services/working-directory'
import { snapshot, tempDir } from '../support/files'
import { fetchText } from '../support/port'
import { previewService, serveInBackground } from '../support/preview-service'
import { recordingSpawner, type SpawnedCommand } from '../support/spawner'

/**
 * A site of small files.
 * @param outDir - Output folder it was composed from.
 * @param paths - Path of each file.
 * @returns The site.
 */
const siteWith = (
  outDir: string,
  ...paths: ReadonlyArray<string>
): ComposedSite => ({
  outDir,
  views: ['Docs'],
  files: paths.map((path) => ({ path, content: path })),
})

/**
 * The platform's failure for a path that is gone.
 * @param path - The path.
 * @returns The error.
 */
const notFound = (path: string) =>
  PlatformError.systemError({
    _tag: 'NotFound',
    module: 'FileSystem',
    method: 'readDirectory',
    pathOrDescriptor: path,
  })

/** The data file a page load asks for. */
const dataFile = 'preview-data.json'

it.effect('a file that disappears during the check stops a build', () =>
  Effect.gen(function* () {
    const cwd = yield* tempDir
    const site = siteWith(`${cwd}/out`, 'index.html')
    const options = { destination: `${cwd}/site`, force: true }
    const build = (disappears: boolean) =>
      PreviewSite.use((preview) => preview.build(site, options)).pipe(
        Effect.provide(
          previewService({
            replaceFs: (fs) => ({
              readDirectory: (path, listing) =>
                disappears
                  ? Effect.fail(notFound(path))
                  : fs.readDirectory(path, listing),
            }),
          }),
        ),
        Effect.provideService(WorkingDirectory, cwd),
      )
    yield* build(false)
    const before = yield* snapshot(`${cwd}/site`)
    const failure = yield* Effect.flip(build(true))
    expect(failure._tag).toBe('Cli.OutputWriteFailed')
    expect(yield* snapshot(`${cwd}/site`)).toEqual(before)
  }),
)

it.effect('a site that cannot be recorded keeps the earlier build', () =>
  Effect.gen(function* () {
    const cwd = yield* tempDir
    const preview = yield* PreviewSite
    const options = { destination: `${cwd}/site`, force: true }
    const build = (...paths: ReadonlyArray<string>) =>
      preview
        .build(siteWith(`${cwd}/out`, ...paths), options)
        .pipe(Effect.provideService(WorkingDirectory, cwd))
    yield* build('index.html')
    const before = yield* snapshot(`${cwd}/site`)
    const failure = yield* Effect.flip(build('index.html', '../outside.html'))
    expect(failure._tag).toBe('Cli.OutputWriteFailed')
    expect(yield* snapshot(cwd)).toEqual({
      'site/index.html': before['index.html'],
      'site/preview-files.json': before['preview-files.json'],
    })
  }).pipe(Effect.provide(previewService())),
)

it.live('a page load that crashes is a 500 and the server goes on', () =>
  Effect.gen(function* () {
    const url = yield* serveInBackground(siteWith('/out', 'index.html'), {
      recompose: Effect.die(new Error('secret detail')),
    })
    expect(yield* fetchText(`${url}/${dataFile}`)).toMatchObject({
      status: 500,
      body: 'The preview request failed.',
    })
    expect((yield* fetchText(`${url}/`)).status).toBe(200)
  }).pipe(Effect.provide(previewService())),
)

it.live('an interrupted page load is not reported as a failure', () =>
  Effect.gen(function* () {
    const url = yield* serveInBackground(siteWith('/out', 'index.html'), {
      recompose: Effect.interrupt,
    })
    // 503 is the platform's answer for a request the server gave up on.
    expect(yield* fetchText(`${url}/${dataFile}`)).toMatchObject({
      status: 503,
      body: '',
    })
  }).pipe(Effect.provide(previewService())),
)

it.live('--open runs the system command with the address', () => {
  const calls: Array<SpawnedCommand> = []
  return Effect.gen(function* () {
    const url = yield* serveInBackground(siteWith('/out', 'index.html'), {
      open: true,
    })
    // A served request proves that the server fiber went on past the command.
    yield* fetchText(`${url}/`)
    expect(calls.map(({ args }) => args.at(-1))).toEqual([url])
  }).pipe(Effect.provide(previewService({ spawner: recordingSpawner(calls) })))
})

it.live('a machine without a browser gets a warning and keeps serving', () => {
  const warnings: Array<string> = []
  return Effect.gen(function* () {
    const url = yield* serveInBackground(siteWith('/out', 'index.html'), {
      open: true,
    })
    expect((yield* fetchText(`${url}/`)).status).toBe(200)
    expect(warnings).toEqual([`Could not open a browser; open ${url}.`])
  }).pipe(Effect.provide(previewService({ warnings })))
})
