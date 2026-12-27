/**
 * Spec for `specemit mcp serve`: the command binds a real loopback port
 * (the only spec that does, chosen free per run), answers `/health`, lists one
 * tool per selected operation through an MCP `tools/list` request, applies the
 * same selection flags as `mcp`, and frees the port when the run is
 * interrupted. A port already in use exits 1 with the reason and the
 * `--port` flag, on Node and (running `src/bin.ts` under Bun) on Bun.
 */
import { expect, it, vi } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import * as Fiber from 'effect/Fiber'
import { bunCliRun } from '../support/bun-cli'
import { fixture, runCommand, tempDir } from '../support/harness'
import { blockPort, freePort, portIsFree, waitForHealth } from '../support/port'

/** These specs run real generators (and sometimes `tsc`), so the limit is explicit and generous: 180 s per test. */
vi.setConfig({ testTimeout: 180_000 })

const petstore = fixture('petstore-v3.json')

/** MCP request headers: the endpoint answers JSON or an event stream. */
const mcpHeaders = {
  'content-type': 'application/json',
  accept: 'application/json, text/event-stream',
}

/**
 * Ask the server for its tools.
 * @param port - Loopback port.
 * @returns The tool names, sorted.
 */
const listTools = (port: number) =>
  Effect.tryPromise(async () => {
    const response = await fetch(`http://127.0.0.1:${port}/mcp`, {
      method: 'POST',
      headers: mcpHeaders,
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/list',
        params: {},
      }),
    })
    const text = await response.text()
    const data = /^data: (.*)$/m.exec(text)?.[1] ?? text
    const tools: Array<{ name: string }> = JSON.parse(data).result.tools
    return tools.map((tool) => tool.name).sort()
  })

it.live(
  'lists one tool per selected operation, then frees the port when interrupted',
  () =>
    Effect.gen(function* () {
      const cwd = yield* tempDir
      const port = yield* freePort
      const fiber = yield* Effect.forkChild(
        runCommand(
          [
            'mcp',
            'serve',
            petstore,
            '--port',
            String(port),
            '--read-only',
            '--tag',
            'pet',
          ],
          { cwd },
        ),
      )
      expect(yield* waitForHealth(port)).toBe('ok')
      const names = yield* listTools(port)
      expect(names).toEqual([
        'findPetsByStatus',
        'findPetsByTags',
        'getPetById',
      ])
      expect(yield* portIsFree(port)).toBe(false)
      yield* Fiber.interrupt(fiber)
      expect(yield* portIsFree(port)).toBe(true)
    }),
  180_000,
)

it.live(
  'serves every operation when nothing is selected',
  () =>
    Effect.gen(function* () {
      const cwd = yield* tempDir
      const port = yield* freePort
      const fiber = yield* Effect.forkChild(
        runCommand(['mcp', 'serve', petstore, '--port', String(port)], { cwd }),
      )
      yield* waitForHealth(port)
      expect((yield* listTools(port)).length).toBe(19)
      yield* Fiber.interrupt(fiber)
      expect(yield* portIsFree(port)).toBe(true)
    }),
  180_000,
)

it.live(
  'answers 404 for other paths',
  () =>
    Effect.gen(function* () {
      const cwd = yield* tempDir
      const port = yield* freePort
      const fiber = yield* Effect.forkChild(
        runCommand(
          ['mcp', 'serve', petstore, '--port', String(port), '--tag', 'pet'],
          { cwd },
        ),
      )
      yield* waitForHealth(port)
      const status = yield* Effect.promise(() =>
        fetch(`http://127.0.0.1:${port}/other`).then(
          (response) => response.status,
        ),
      )
      expect(status).toBe(404)
      yield* Fiber.interrupt(fiber)
    }),
  180_000,
)

/** The busy-port message for a loopback port. */
const busy = (port: number) =>
  `error: Cannot serve on 127.0.0.1:${port}: the port is already in use. Stop what is using it, or pass another port with --port <number> (0 picks a free one).`

it.live(
  'a port already in use exits 1 with the reason and the --port flag',
  () =>
    Effect.gen(function* () {
      const cwd = yield* tempDir
      const port = yield* freePort
      yield* blockPort(port)
      const run = yield* runCommand(
        ['mcp', 'serve', petstore, '--port', String(port), '--tag', 'pet'],
        { cwd },
      )
      expect(run.code).toBe(1)
      expect(run.stderr).toContain(`${busy(port)}\n`)
    }).pipe(Effect.scoped),
  180_000,
)

it.live(
  'a port already in use exits 1 with the same message under Bun',
  () =>
    Effect.gen(function* () {
      const cwd = yield* tempDir
      const port = yield* freePort
      yield* blockPort(port)
      const run = yield* bunCliRun(cwd, [
        'mcp',
        'serve',
        petstore,
        '--port',
        String(port),
        '--tag',
        'pet',
      ])
      expect({ code: run.code, stderr: run.stderr }).toMatchObject({
        code: 1,
        stderr: expect.stringContaining(`${busy(port)}\n`),
      })
    }).pipe(Effect.scoped),
  180_000,
)

it.effect('rejects a port outside 0 to 65535 with exit 2', () =>
  Effect.gen(function* () {
    const cwd = yield* tempDir
    const run = yield* runCommand(
      ['mcp', 'serve', petstore, '--port', '70000'],
      { cwd },
    )
    expect(run.code).toBe(2)
    expect(run.stderr).toContain('--port')
  }),
)
