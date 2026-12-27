/**
 * Options of the capture program, read with `effect/Config` from the
 * environment: `CHROME_PATH` (the Chrome or Chromium executable; defaults to
 * the macOS application path) and `CAPTURE_PREVIEW_PORT` (a fixed preview
 * port; unset picks a free uncommon one). `loadCaptureOptions` is the only
 * reader; services receive the decoded record.
 */
import * as Config from 'effect/Config'
import * as Effect from 'effect/Effect'
import * as Option from 'effect/Option'
import type { CaptureOptions } from './capture.config.types'
export type * from './capture.config.types'

/** Where Google Chrome lives on macOS; other systems set `CHROME_PATH`. */
const macChrome = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'

const options = Config.all({
  chromePath: Config.String('CHROME_PATH').pipe(Config.withDefault(macChrome)),
  previewPort: Config.option(Config.Port('CAPTURE_PREVIEW_PORT')),
})

/**
 * Decode the capture options from the environment.
 * @returns The options, or a `ConfigError` for an invalid `CAPTURE_PREVIEW_PORT`.
 */
export const loadCaptureOptions: Effect.Effect<
  CaptureOptions,
  Config.ConfigError
> = Effect.map(options, (value) => ({
  chromePath: value.chromePath,
  previewPort: Option.getOrUndefined(value.previewPort),
}))
