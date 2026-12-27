/**
 * The Bun platform: `@effect/platform-bun` services, the fetch HTTP client,
 * the HTTP listener, and Bun's `runMain`, which interrupts the program on SIGINT/SIGTERM. Loaded
 * by `bin.ts` only when `process.versions.bun` is set.
 */
import * as BunRuntime from '@effect/platform-bun/BunRuntime'
import * as BunServices from '@effect/platform-bun/BunServices'
import { bunHttpListener } from './http-listener.bun'
import { makePlatform } from './platform'

/** Bun services plus the fetch HTTP client and Bun's HTTP server. */
export const platform = makePlatform(BunServices.layer, bunHttpListener)

/** Bun's main-program runner. */
export const runMain = BunRuntime.runMain
