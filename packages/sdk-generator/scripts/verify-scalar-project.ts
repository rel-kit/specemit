import assert from 'node:assert/strict'
import { writeFile } from 'node:fs/promises'
import path from 'node:path'
import * as BunRuntime from '@effect/platform-bun/BunRuntime'
import * as Effect from 'effect/Effect'
import * as Option from 'effect/Option'
import * as Stream from 'effect/Stream'
import { artifactProgram } from '../src/generator/artifact-workflows/program'
import { VerificationHarnessService } from './verification-harness.service'

/**
 * Exercise the trusted offline fixture through its actual Bun server and browser.
 * @returns Lazy verified completion after browser, API, child process and directory cleanup.
 */
const main = Effect.scoped(
  Effect.gen(function* () {
    const harness = yield* VerificationHarnessService
    const directory = yield* harness.temporaryDirectory(
      'specemit-scalar-runtime-',
    )
    const session = `specemit-scalar-${process.pid}`

    /**
     * Run a bounded browser command in the owned verification session.
     * @param args - Trusted agent-browser command and arguments.
     * @returns Lazy stdout; command failures propagate through the executable boundary.
     */
    const browser = (...args: string[]) =>
      harness.run(
        ['agent-browser', '--session', session, ...args],
        directory,
        30_000,
      )

    yield* Effect.addFinalizer(() => browser('close').pipe(Effect.ignore))
    const api = yield* Effect.acquireRelease(
      Effect.sync(() =>
        Bun.serve({
          port: 0,
          hostname: '127.0.0.1',

          /**
           * Fetch for offline reference generation.
           * @returns The `Response` result.
           */
          fetch: () =>
            new Response(
              '<!doctype html><html><body><h1>API request failed</h1></body></html>',
              {
                status: 404,
                headers: {
                  'content-type': 'text/html',
                  'access-control-allow-origin': '*',
                },
              },
            ),
        }),
      ),
      (api) => Effect.sync(() => api.stop(true)),
    )
    const document = yield* Effect.tryPromise(() =>
      Bun.file(
        new URL(
          '../fixtures/artifact-workflows/compatibility.json',
          import.meta.url,
        ),
      ).json(),
    )
    document.servers = [{ url: api.url.origin }]
    const result = yield* artifactProgram({
      action: 'scalar-reference',
      source: { content: JSON.stringify(document) },
    })
    assert.equal(result.kind, 'artifact')
    if (result.kind !== 'artifact')
      return yield* Effect.fail(new Error('Expected output'))
    yield* Effect.forEach(
      result.files,
      (file) =>
        Effect.tryPromise(() =>
          writeFile(path.join(directory, file.path), file.content),
        ),
      { concurrency: 4, discard: true },
    )
    const server = yield* harness.start(['bun', 'run', 'start'], directory, {
      PORT: '0',
    })
    // Read complete lines; startup output may be split across arbitrary OS chunks.
    const ready = yield* Stream.runHead(
      Stream.decodeText(server.stdout).pipe(
        Stream.splitLines,
        Stream.filter((line) => /http:\/\/[^\s]+/.test(line)),
      ),
    ).pipe(Effect.timeout('1 minute'))
    const url = Option.isSome(ready)
      ? ready.value.match(/http:\/\/[^\s]+/)?.[0]
      : undefined
    assert(url, 'Generated server must print its bound loopback URL')
    const response = yield* Effect.tryPromise((signal) =>
      fetch(url, { signal }),
    )
    assert.equal(response.status, 200)
    assert(
      response.headers
        .get('content-security-policy')
        ?.includes("frame-ancestors 'none'"),
    )
    assert.equal(
      (yield* Effect.tryPromise((signal) =>
        fetch(new URL('/server.ts', url), { signal }),
      )).status,
      404,
    )
    assert.equal(
      (yield* Effect.tryPromise((signal) =>
        fetch(url, { method: 'POST', signal }),
      )).status,
      405,
    )
    assert.equal(
      (yield* Effect.tryPromise((signal) =>
        fetch(new URL('/openapi.json', url), { signal }),
      )).status,
      200,
    )
    yield* browser('open', url)
    yield* browser('wait', '--text', 'Artifact compatibility')
    const snapshot = yield* browser('snapshot', '-i')
    assert(snapshot.includes('health'))
    assert(snapshot.includes('Test Request'))
    yield* browser(
      'eval',
      `(() => {
    document.addEventListener('securitypolicyviolation', event => {
      if (event.effectiveDirective.startsWith('frame-')) document.documentElement.dataset.blockedFrame = 'true';
    });
    document.body.addEventListener('load', event => {
      const frame = event.target;
      if (frame.tagName === 'IFRAME' && frame.src.startsWith('blob:')) frame.dataset.previewLoaded = 'true';
    }, true);
    [...document.querySelectorAll('button')].find(button => button.textContent === 'Test Request(get /health)').click();
    return true;
  })()`,
    )
    yield* browser(
      'wait',
      '--fn',
      `[...document.querySelectorAll('button')].some(button => button.textContent.includes('Send get request to') && button.getClientRects().length)`,
    )
    yield* browser(
      'eval',
      `[...document.querySelectorAll('button')].find(button => button.textContent.includes('Send get request to') && button.getClientRects().length).click()`,
    )
    yield* browser(
      'wait',
      '--fn',
      `!!document.querySelector('iframe[data-preview-loaded="true"]')`,
    )
    assert.equal(
      JSON.parse(
        yield* browser(
          'eval',
          `!document.documentElement.dataset.blockedFrame && document.querySelector('iframe[src^="blob:"]').getAttribute('sandbox') === ''`,
        ),
      ),
      true,
    )
    assert((yield* browser('snapshot')).includes('API request failed'))
    const problems = yield* browser('errors')
    assert(!problems.trim(), problems)
    yield* Effect.logInfo(
      'Scalar: isolated Bun start, local assets, HTTP restrictions and sandboxed HTML error rendering passed',
    )
  }),
)

BunRuntime.runMain(main.pipe(Effect.provide(VerificationHarnessService.layer)))
