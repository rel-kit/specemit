/**
 * The smoke driver: a separate Bun process that imports one generated SDK
 * and makes one live call through it, so generated code never runs inside the
 * validation itself and a hanging call can be killed. Arguments: the absolute
 * path of the SDK's `index.ts` and the call as JSON (`SmokeRequest`). It
 * always exits 0 and prints one `SmokeReply` line: `ok` with a preview of the
 * response, `unavailable` when the remote API answered 5xx or 429 or the
 * network failed, `failed` for everything else (a missing resource, a 4xx, a
 * response the SDK rejects). The SDK's `zod` import resolves through
 * `NODE_PATH`, set by `SmokeCaller`.
 */
import * as BunRuntime from '@effect/platform-bun/BunRuntime'
import * as Console from 'effect/Console'
import * as Data from 'effect/Data'
import * as Effect from 'effect/Effect'
import * as Schema from 'effect/Schema'
import { SdkModule, SmokeRequest } from './smoke.schemas'
import type { SdkMethod, SdkNode, SmokeReply } from './smoke.types'

/** A smoke call that did not succeed, already classified. */
class SmokeProblem extends Data.TaggedError('RealWorld.SmokeProblem')<{
  /** `unavailable` for a remote or network problem, otherwise `failed`. */
  readonly status: 'failed' | 'unavailable'
  /** What went wrong, short enough for the report. */
  readonly detail: string
}> {}

/** Messages of network-level failures raised by `fetch` under Bun and Node. */
const networkFailure =
  /fetch failed|unable to connect|socket|ECONN|ENOTFOUND|EAI_AGAIN|ETIMEDOUT|timed? ?out|certificate/i

/**
 * Classify what the SDK call rejected with.
 * @param error - The rejection; the generated `ApiError` carries the HTTP `status`.
 * @returns `unavailable` for 5xx, 429 and network failures, otherwise `failed`.
 */
const classify = (error: Error): SmokeProblem => {
  const status = Reflect.get(error, 'status')
  if (typeof status === 'number') {
    const remote = status >= 500 || status === 429
    return new SmokeProblem({
      status: remote ? 'unavailable' : 'failed',
      detail: `HTTP ${status}: ${error.message}`,
    })
  }
  return new SmokeProblem({
    status: networkFailure.test(error.message) ? 'unavailable' : 'failed',
    detail: error.message,
  })
}

/**
 * Find the method to call by walking the client's resources.
 * @param client - The constructed SDK client.
 * @param resource - Dotted accessor path, such as `api.berries`.
 * @param method - The method name on that resource.
 * @returns The resource and its method; `SmokeProblem` when a name is missing.
 */
const locate = Effect.fn('SmokeDriver.locate')(function* (
  client: SdkNode,
  resource: string,
  method: string,
) {
  let node = client
  for (const name of resource.split('.')) {
    const next = node[name]
    if (typeof next !== 'object' || next === null)
      return yield* new SmokeProblem({
        status: 'failed',
        detail: `the SDK has no resource "${name}" in ${resource}`,
      })
    node = next
  }
  const found = node[method]
  if (typeof found !== 'function')
    return yield* new SmokeProblem({
      status: 'failed',
      detail: `${resource} has no method "${method}"`,
    })
  return { target: node, invoke: found satisfies SdkMethod }
})

/**
 * Import the SDK and make the call.
 * @param sdkIndex - Absolute path of the generated `index.ts`.
 * @param requestJson - The call as JSON text.
 * @returns The `ok` reply with a response preview; `SmokeProblem` otherwise.
 */
const callSdk = Effect.fn('SmokeDriver.call')(function* (
  sdkIndex: string,
  requestJson: string,
) {
  const request = yield* Schema.decodeUnknownEffect(SmokeRequest)(requestJson)
  const imported = yield* Effect.tryPromise(() => import(sdkIndex))
  const sdk = yield* Schema.decodeUnknownEffect(SdkModule)(imported)
  const client =
    request.baseUrl === undefined
      ? new sdk.SdkClient()
      : new sdk.SdkClient({ baseUrl: request.baseUrl })
  const { target, invoke } = yield* locate(
    client,
    request.resource,
    request.method,
  )
  const input = request.input === undefined ? [] : [request.input]
  const response = yield* Effect.tryPromise({
    // The method is called on its resource: generated methods read `this.client`.
    try: () => Reflect.apply(invoke, target, input),
    catch: (cause) =>
      classify(cause instanceof Error ? cause : new Error(String(cause))),
  })
  const preview = (JSON.stringify(response) ?? 'no content').slice(0, 140)
  return { status: 'ok', detail: preview } satisfies SmokeReply
})

const program = callSdk(process.argv[2] ?? '', process.argv[3] ?? '').pipe(
  Effect.catchTag('RealWorld.SmokeProblem', (problem) =>
    Effect.succeed<SmokeReply>({
      status: problem.status,
      detail: problem.detail,
    }),
  ),
  Effect.catch((error) =>
    Effect.succeed<SmokeReply>({ status: 'failed', detail: error.message }),
  ),
  Effect.flatMap((reply) => Console.log(JSON.stringify(reply))),
)

BunRuntime.runMain(program)
