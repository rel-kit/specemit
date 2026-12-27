/**
 * Helpers the Node and Bun `HttpListener` implementations share: turning the
 * platform's bound socket address into the CLI's `ListenAddress`, and a bind
 * failure into `ServeFailed` whose reason a user can act on (for a busy port,
 * the `--port` flag that changes it), never the platform's own error text.
 */
import type * as NetAddress from 'effect/net/NetAddress'
import { ServeFailed } from '../errors'
import type { ListenAddress, ListenOptions } from './http-listener.types'

/** Reasons for the system codes a bind can fail with. */
const bindReasons: Readonly<Record<string, string>> = {
  EADDRINUSE:
    'the port is already in use. Stop what is using it, or pass another port with --port <number> (0 picks a free one).',
  EACCES:
    'permission denied for this port. Pass a port above 1023 with --port <number>.',
  EADDRNOTAVAIL: 'the address is not available on this machine.',
}

/**
 * The system error code an object carries, if any.
 * @param value - An error or its cause.
 * @returns Its string `code`, such as `EADDRINUSE`.
 */
const codeOf = (value: object | null): string | undefined =>
  value !== null && 'code' in value && typeof value.code === 'string'
    ? value.code
    : undefined

/**
 * The user-facing reason a bind failed. Bun puts the system code on the
 * error; Node puts it on the socket error it wraps as `cause`.
 * @param error - The platform's bind failure.
 * @returns A reason for the known system codes; otherwise a generic one naming the code.
 */
const bindReason = (error: Error): string => {
  const code =
    codeOf(error) ??
    (typeof error.cause === 'object' ? codeOf(error.cause) : undefined)
  if (code === undefined) return 'the server could not start.'
  return bindReasons[code] ?? `the server could not start (${code}).`
}

/**
 * The address a server actually bound.
 * @param options - What was requested.
 * @param address - The platform's socket address.
 * @returns The requested host and the bound port (the real one when `0` was requested).
 */
export const boundAddress = (
  options: ListenOptions,
  address: NetAddress.SocketAddress,
): ListenAddress => ({
  host: options.host,
  port: address._tag === 'UnixPathAddress' ? options.port : address.port,
})

/**
 * Translate a platform bind failure.
 * @param options - What was requested.
 * @returns A mapper from the platform error to `ServeFailed` (exit 1).
 */
export const bindFailed =
  (options: ListenOptions) =>
  (error: Error): ServeFailed =>
    new ServeFailed({
      host: options.host,
      port: options.port,
      detail: bindReason(error),
    })
