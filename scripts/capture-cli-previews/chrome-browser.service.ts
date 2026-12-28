/**
 * The `ChromeBrowser` service: launches the installed Google Chrome headless
 * with a throwaway profile folder and an OS-chosen DevTools port
 * (`--remote-debugging-port=0`), reads the port and browser endpoint Chrome
 * writes to `DevToolsActivePort` in that folder, and connects the protocol
 * client. It never touches another Chrome: the profile is its own, the port is
 * not fixed, and only the child it spawned is stopped. `agent-browser`'s
 * screenshot does not render on the development machines this was written on,
 * which is why the capture drives Chrome directly (see `design.md`, phase 8).
 */
import * as Context from 'effect/Context'
import * as Effect from 'effect/Effect'
import * as FileSystem from 'effect/FileSystem'
import * as Layer from 'effect/Layer'
import * as Path from 'effect/Path'
import * as Schedule from 'effect/Schedule'
import { BrowserFailed } from './capture.errors'
import { loadCaptureOptions } from './capture.config'
import { captureSettings } from './capture.views'
import { capturePage } from './capture-page'
import { openCdp } from './cdp.connection'
import type { BrowserHandle, ChromeBrowserShape } from './chrome-browser.types'
import { CommandRunner } from './command-runner.service'
export type * from './chrome-browser.types'

/**
 * Chrome flags that make rendering reproducible and keep the run self-contained.
 * @param profile - The run's own profile folder.
 * @returns Command-line arguments.
 */
const chromeFlags = (profile: string): ReadonlyArray<string> => [
  '--headless=new',
  '--remote-debugging-port=0',
  `--user-data-dir=${profile}`,
  `--window-size=${captureSettings.width},${captureSettings.height}`,
  `--force-device-scale-factor=${captureSettings.deviceScaleFactor}`,
  '--hide-scrollbars',
  '--force-color-profile=srgb',
  '--font-render-hinting=none',
  '--disable-lcd-text',
  '--disable-extensions',
  '--no-first-run',
  '--no-default-browser-check',
  '--mute-audio',
  'about:blank',
]

/**
 * Wait for Chrome to publish its endpoint and return the `ws://` URL.
 * @param profile - Chrome's profile folder, where `DevToolsActivePort` appears.
 * @returns The browser endpoint; fails with `BrowserFailed` after 30 seconds.
 */
const readEndpoint = Effect.fn('ChromeBrowser.readEndpoint')(function* (
  profile: string,
) {
  const fs = yield* FileSystem.FileSystem
  const path = yield* Path.Path
  return yield* fs
    .readFileString(path.join(profile, 'DevToolsActivePort'))
    .pipe(
      Effect.flatMap((text) => {
        const [port, endpoint] = text.split('\n')
        return port && endpoint
          ? Effect.succeed(`ws://127.0.0.1:${port}${endpoint}`)
          : Effect.fail(
              new BrowserFailed({
                step: 'launch',
                detail: 'endpoint file is incomplete',
              }),
            )
      }),
      Effect.retry({ schedule: Schedule.spaced('200 millis'), times: 150 }),
      Effect.mapError(
        () =>
          new BrowserFailed({
            step: 'launch',
            detail:
              'Chrome did not publish a DevTools endpoint within 30 seconds',
          }),
      ),
    )
})

/**
 * Start Chrome with a scoped profile folder and connect to it.
 * @returns A handle that captures views; Chrome stops and the profile is removed when the scope closes.
 */
const launchChrome = Effect.fn('ChromeBrowser.launch')(function* () {
  const fs = yield* FileSystem.FileSystem
  const runner = yield* CommandRunner
  const options = yield* loadCaptureOptions.pipe(
    Effect.mapError(
      (error) => new BrowserFailed({ step: 'config', detail: error.message }),
    ),
  )
  const profile = yield* fs
    .makeTempDirectoryScoped({ prefix: 'specemit-chrome-' })
    .pipe(
      Effect.mapError(
        (error) => new BrowserFailed({ step: 'launch', detail: error.message }),
      ),
    )
  yield* runner.start({
    command: options.chromePath,
    args: chromeFlags(profile),
    cwd: profile,
  })
  const connection = yield* openCdp(yield* readEndpoint(profile))
  yield* Effect.logInfo('Chrome is running headless')
  const handle: BrowserHandle = {
    capture: (origin, view, paths) =>
      capturePage(connection, origin, view, paths),
  }
  return handle
})

/** Launches the capture browser. */
export class ChromeBrowser extends Context.Service<
  ChromeBrowser,
  ChromeBrowserShape
>()('specemit/capture/ChromeBrowser') {
  /** Capture the platform services once; `launch` runs with them. */
  static readonly make = Effect.gen(function* () {
    const services = yield* Effect.context<
      FileSystem.FileSystem | Path.Path | CommandRunner
    >()
    const launch: ChromeBrowserShape['launch'] = () =>
      launchChrome().pipe(Effect.provideContext(services))
    return ChromeBrowser.of({ launch })
  })

  /** The live Layer; needs `FileSystem`, `Path` and `CommandRunner`. */
  static readonly layer = Layer.effect(this, this.make)
}
