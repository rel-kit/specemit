/**
 * Spec for `specemit preview` as a server: it prints its address, serves only
 * the site's own files on `127.0.0.1` and `localhost`, refuses requests that
 * name another host, shows edits on the next
 * page load, and frees the port when interrupted. The viewer is a fake page.
 */
import { expect, it, vi } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import * as Fiber from 'effect/Fiber'
import { fakeViewer, fakeViewerPage } from '../support/fake-viewer'
import {
  fixture,
  runCommand,
  snapshot,
  tempDir,
  writeFiles,
} from '../support/harness'
import { fetchText, freePort, portIsFree, statusForHost } from '../support/port'

/** Generating docs runs the SDK parser: 180 s per test. */
vi.setConfig({ testTimeout: 180_000 })

/** The page the specs edit, relative to the output folder. */
const editedPage = 'docs/reference/(api)/pet/add-pet.mdx'

/**
 * Generate petstore's docs into `out/` and preview them.
 * @returns The project folder, the port and the running command.
 */
const startPreview = Effect.gen(function* () {
  const cwd = yield* tempDir
  const docs = ['docs', fixture('petstore-v3.json'), '-o', 'out']
  expect((yield* runCommand(docs, { cwd })).code).toBe(0)
  const port = yield* freePort
  const viewer = yield* fakeViewer
  const fiber = yield* Effect.forkChild(
    runCommand(['preview', 'out', '--port', String(port)], { cwd, viewer }),
  )
  return { cwd, port, fiber }
})

it.live('serves the site on both loopback names, then frees the port', () =>
  Effect.gen(function* () {
    const { port, fiber } = yield* startPreview
    const page = yield* fetchText(`http://127.0.0.1:${port}/`)
    expect(page).toEqual({
      status: 200,
      type: 'text/html; charset=utf-8',
      body: fakeViewerPage,
    })
    expect((yield* fetchText(`http://localhost:${port}/`)).status).toBe(200)
    const data = yield* fetchText(`http://localhost:${port}/preview-data.json`)
    expect(data.type).toBe('application/json; charset=utf-8')
    expect(JSON.parse(data.body).operationCount).toBe(19)
    yield* Fiber.interrupt(fiber)
    expect(yield* portIsFree(port)).toBe(true)
    expect(yield* portIsFree(port, '[::1]')).toBe(true)
  }),
)

it.live('answers 404 for anything that is not part of the site', () =>
  Effect.gen(function* () {
    const { port, fiber } = yield* startPreview
    for (const path of [
      'missing.html',
      'specemit.manifest.json',
      '..%2F..%2Fout%2Fspecemit.manifest.json',
      '%E0%A4%A',
      '/',
    ])
      expect(
        (yield* fetchText(`http://127.0.0.1:${port}/${path}`)).status,
      ).toBe(404)
    yield* Fiber.interrupt(fiber)
  }),
)

it.live('refuses requests addressed to another host', () =>
  Effect.gen(function* () {
    const { port, fiber } = yield* startPreview
    yield* fetchText(`http://127.0.0.1:${port}/`)
    for (const host of ['evil.example', 'localhost.evil.example'])
      expect(yield* statusForHost(port, `${host}:${port}`)).toBe(403)
    for (const host of ['localhost', 'app.localhost', '127.0.0.1', '[::1]'])
      expect(yield* statusForHost(port, `${host}:${port}`)).toBe(200)
    yield* Fiber.interrupt(fiber)
  }),
)

it.live('a page load shows files as they are on disk', () =>
  Effect.gen(function* () {
    const { cwd, port, fiber } = yield* startPreview
    const load = fetchText(`http://127.0.0.1:${port}/preview-data.json`)
    const addPet = Effect.map(load, ({ body }) =>
      JSON.parse(body).docs.pages.find(
        (page: { id: string }) => page.id === 'pet/add-pet',
      ),
    )
    expect(yield* addPet).not.toHaveProperty('editedAt')
    const original = (yield* snapshot(`${cwd}/out`))[editedPage] ?? ''
    yield* writeFiles(`${cwd}/out`, { [editedPage]: `${original}\nMy note\n` })
    const edited = yield* addPet
    expect(edited.markdown).toContain('My note')
    expect(edited.editedAt).toMatch(/^\d{4}-\d\d-\d\dT/)
    // A broken output folder is explained instead of served stale.
    yield* writeFiles(`${cwd}/out`, { 'specemit.manifest.json': '{' })
    expect(yield* load).toMatchObject({ status: 500 })
    yield* Fiber.interrupt(fiber)
  }),
)
