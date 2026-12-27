/**
 * The Node.js platform: `@effect/platform-node` services, the fetch HTTP
 * client, and Node's `runMain`, which interrupts the program on SIGINT/SIGTERM.
 * Loaded by `bin.ts` only when the process is not Bun.
 */
import * as NodeRuntime from '@effect/platform-node/NodeRuntime'
import * as NodeServices from '@effect/platform-node/NodeServices'
import { nodeHttpListener } from './http-listener.node'
import { makePlatform } from './platform'

/** Node services plus the fetch HTTP client and Node's HTTP server. */
export const platform = makePlatform(NodeServices.layer, nodeHttpListener)

/** Node's main-program runner. */
export const runMain = NodeRuntime.runMain
