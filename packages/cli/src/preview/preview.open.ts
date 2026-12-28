/**
 * Opens the preview in the default browser with the system's own command. A
 * machine without one (a container, a server) gets a warning; the preview
 * keeps running.
 */
import * as Effect from 'effect/Effect'
import * as ChildProcess from 'effect/process/ChildProcess'
import type { PreviewDeps } from './preview.types'

/** Commands that open a URL, by `process.platform`; anything else uses `xdg-open`. */
const openers: Readonly<Record<string, readonly [string, ...string[]]>> = {
  darwin: ['open'],
  win32: ['cmd', '/c', 'start', ''],
}

/**
 * Open a URL.
 * @param deps - Process spawner and reporter.
 * @param url - Address of the preview.
 * @returns A lazy open that never fails.
 */
export const openBrowser = Effect.fn('PreviewSite.openBrowser')(function* (
  deps: PreviewDeps,
  url: string,
) {
  const [command, ...args] = openers[process.platform] ?? ['xdg-open']
  const opened = yield* deps.spawner
    .spawn(
      ChildProcess.make(command, [...args, url], {
        stdin: 'ignore',
        stdout: 'ignore',
        stderr: 'ignore',
      }),
    )
    .pipe(
      Effect.flatMap((opener) => opener.exitCode),
      Effect.map((code) => code === 0),
      Effect.orElseSucceed(() => false),
    )
  if (!opened)
    yield* deps.reporter.warn(`Could not open a browser; open ${url}.`)
}, Effect.scoped)
