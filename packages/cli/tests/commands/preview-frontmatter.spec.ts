/**
 * Spec for operations whose tag or summary YAML could read as something other
 * than text (a number, a date, a list item): each keeps its page title and its
 * place in the API Reference, also when a person wrote the value unquoted.
 */
import { expect, it, vi } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import { fakeViewer } from '../support/fake-viewer'
import {
  readText,
  runCommand,
  snapshot,
  tempDir,
  writeFiles,
} from '../support/harness'
import { previewData } from '../support/preview-site'

/** Generating targets runs the real generators: 180 s per test. */
vi.setConfig({ testTimeout: 180_000 })

/** Summaries and tags to generate, one operation each. */
const operations = [
  { operationId: 'listA', summary: '404', tag: '2024' },
  { operationId: 'listB', summary: '- List b', tag: 'things' },
  { operationId: 'listC', summary: '2024-01-01', tag: '1.0' },
] as const

/** A specification with those operations. */
const specification = JSON.stringify({
  openapi: '3.0.3',
  info: { title: 'Edge API', version: '1.0.0' },
  paths: Object.fromEntries(
    operations.map(({ operationId, summary, tag }) => [
      `/${operationId}`,
      {
        get: {
          operationId,
          summary,
          tags: [tag],
          responses: { 200: { description: 'ok' } },
        },
      },
    ]),
  ),
})

it.effect('number-like and list-like text stays text', () =>
  Effect.gen(function* () {
    const cwd = yield* tempDir
    const viewer = yield* fakeViewer
    yield* writeFiles(cwd, { 'api.json': specification })
    const generate = ['generate', 'api.json', '-t', 'docs', '-o', 'out']
    expect((yield* runCommand(generate, { cwd })).code).toBe(0)
    const shown = Effect.fnUntraced(function* (site: string) {
      const build = ['preview', 'out', '--build', site]
      expect((yield* runCommand(build, { cwd, viewer })).code).toBe(0)
      const data = previewData(yield* snapshot(`${cwd}/${site}`))
      return (data.docs?.pages ?? []).flatMap(({ title, operation }) =>
        operation
          ? [
              {
                operationId: operation.operationId,
                summary: title,
                tag: operation.tag,
              },
            ]
          : [],
      )
    })
    const generated = yield* shown('site')
    expect(generated).toHaveLength(operations.length)
    expect(generated).toEqual(expect.arrayContaining([...operations]))

    // The same page with its quotes removed, as a person would write it.
    const page = 'out/docs/reference/(api)/2024/list-a.mdx'
    const text = yield* readText(`${cwd}/${page}`)
    // The formatter writes YAML strings with single quotes.
    expect(text).toContain("title: '404'")
    yield* writeFiles(cwd, {
      [page]: text.replace("'404'", '404').replace("'2024'", '2024'),
    })
    expect(yield* shown('edited')).toEqual(generated)
  }),
)
