/**
 * Reads the generated documentation folder for the Docs and API Reference
 * views. Pages come from disk, not from the manifest, so edits and pages
 * people add show up; a page whose bytes differ from the manifest carries the
 * date it was changed. Unreadable frontmatter costs a page its title, not the
 * preview. A `docs` target without `reference/` was written by an older
 * Specemit and is a usage error (exit 2).
 */
import * as Effect from 'effect/Effect'
import * as Option from 'effect/Option'
import * as Schema from 'effect/Schema'
import { parse } from 'yaml'
import type { DocsData, DocsPage } from '@specemit/preview-viewer'
import { sha256 } from '@specemit/sdk-generator-shared/generator/artifact-workflows/hash'
import { UsageError } from '../errors'
import type { ManifestTargetRecord } from '../manifest/manifest.types'
import { folderItems } from './preview.docs.nav'
import { DocsFrontmatter, DocsMetaText } from './preview.docs.schemas'
import type { DocsMetaFile } from './preview.docs.types'
import { requireInside } from './preview.paths'
import type { ComposeInput, PreviewDeps } from './preview.types'

/** Content folder inside the `docs` target. */
const contentRoot = 'reference'

/** Response statuses listed under "Responses" on an operation page. */
const statusHeading = /^#### (\d{3}|\dXX|default)\b/gm

/**
 * Decode a page's frontmatter.
 * @param markdown - The page.
 * @returns The fields read; empty when there are none or they cannot be decoded.
 */
const readFrontmatter = (markdown: string) => {
  const block = /^---\r?\n([\s\S]*?)\r?\n---/.exec(markdown)?.[1]
  // `failsafe` reads every value as text: a page titled `404` or a tag `2024`
  // must not become a number, which would cost the page its operation.
  return Effect.try(() => parse(block ?? '{}', { schema: 'failsafe' })).pipe(
    Effect.flatMap(Schema.decodeUnknownEffect(DocsFrontmatter)),
    Effect.orElseSucceed((): typeof DocsFrontmatter.Type => ({})),
  )
}

/**
 * The page id of a file.
 * @param name - Path below the content root without extension, such as `(api)/pet/add-pet`.
 * @returns The path without groups, such as `pet/add-pet`; a folder's index page takes the folder's path.
 */
const pageId = (name: string): string =>
  name
    .split('/')
    .filter((part) => !/^\(.*\)$/.test(part))
    .join('/')
    .replace(/\/index$/, '')

/**
 * The kind of a page.
 * @param id - Page id.
 * @param isOperation - Whether its frontmatter names an operation.
 * @returns The kind; the content root's index page is the overview.
 */
const pageKind = (id: string, isOperation: boolean): DocsPage['kind'] => {
  if (isOperation) return 'operation'
  return id === 'index' ? 'overview' : 'page'
}

/**
 * Describe a page for the viewer.
 * @param name - Path below the content root without extension.
 * @param file - Path relative to the output folder.
 * @param markdown - The page.
 * @param editedAt - When it was changed, if it no longer matches the manifest.
 * @returns The page.
 */
const toPage = Effect.fnUntraced(function* (
  name: string,
  file: string,
  markdown: string,
  editedAt: string | undefined,
) {
  const { title, _openapi } = yield* readFrontmatter(markdown)
  const id = pageId(name)
  const kind = pageKind(id, _openapi !== undefined)
  return {
    id,
    kind,
    title: kind === 'overview' ? 'Overview' : title ?? id,
    file,
    markdown,
    ...(editedAt === undefined ? {} : { editedAt }),
    ...(_openapi === undefined
      ? {}
      : {
          operation: {
            operationId: _openapi.operationId,
            method: _openapi.method.toUpperCase(),
            path: _openapi.path,
            tag: _openapi.tag,
            statuses: [...markdown.matchAll(statusHeading)].flatMap(
              ([, status]) => status ?? [],
            ),
          },
        }),
  } satisfies DocsPage
})

/**
 * Read a file of the content folder.
 * @param deps - Platform services.
 * @param input - Output folder.
 * @param record - The manifest's `docs` record.
 * @param entry - Path relative to `docs/reference/`.
 * @returns The text, and the change date when it differs from what was generated.
 */
const readContent = Effect.fnUntraced(function* (
  deps: PreviewDeps,
  input: ComposeInput,
  record: ManifestTargetRecord,
  entry: string,
) {
  const file = deps.path.join(input.outDir, 'docs', contentRoot, entry)
  const text = yield* deps.fs.readFileString(file)
  const generated = record.files.find(
    ({ path }) => path === `${contentRoot}/${entry}`,
  )
  if (generated?.sha256 === sha256(text)) return { text, editedAt: undefined }
  const { mtime } = yield* deps.fs.stat(file)
  const changed = Option.getOrElse(mtime, () => new Date(0))
  return { text, editedAt: changed.toISOString() }
})

/**
 * Read the documentation folder.
 * @param deps - Platform services.
 * @param input - Output folder and manifest.
 * @param record - The manifest's `docs` record.
 * @returns The sidebar and pages, overview first; `UsageError` when there are none to show or one links out of the output folder.
 */
export const readDocs = Effect.fn('PreviewSite.readDocs')(function* (
  deps: PreviewDeps,
  input: ComposeInput,
  record: ManifestTargetRecord,
) {
  const root = deps.path.join(input.outDir, 'docs', contentRoot)
  const cannotRead = new UsageError({
    detail: `${input.outDisplay}/docs/${contentRoot} has no pages to preview, or one cannot be read. Regenerate with \`specemit generate\`.`,
  })
  const entries = (yield* deps.fs
    .readDirectory(root, { recursive: true })
    .pipe(Effect.mapError(() => cannotRead)))
    .map((entry) => entry.split(deps.path.sep).join('/'))
    .sort()
  yield* requireInside(
    deps,
    input,
    entries.map((entry) => deps.path.join(root, entry)),
  )
  const pages = new Map<string, DocsPage>()
  const metas = new Map<string, DocsMetaFile>()
  yield* Effect.forEach(
    entries,
    Effect.fnUntraced(function* (entry) {
      const name = /^(.*)\.mdx?$/.exec(entry)?.[1]
      const folder = /^(?:(.*)\/)?meta\.json$/.exec(entry)
      if (name === undefined && folder === null) return
      const content = yield* readContent(deps, input, record, entry)
      if (name !== undefined) {
        const file = `docs/${contentRoot}/${entry}`
        pages.set(
          name,
          yield* toPage(name, file, content.text, content.editedAt),
        )
        return
      }
      const meta = yield* Schema.decodeEffect(DocsMetaText)(content.text).pipe(
        Effect.option,
      )
      if (Option.isSome(meta)) metas.set(folder?.[1] ?? '', meta.value)
    }),
    { concurrency: 16, discard: true },
  ).pipe(Effect.mapError(() => cannotRead))
  if (pages.size === 0) return yield* cannotRead
  const rank = ({ kind }: DocsPage) => (kind === 'overview' ? 0 : 1)
  return {
    navigation: folderItems({ pages, metas }, ''),
    pages: [...pages.values()].sort(
      (a, b) => rank(a) - rank(b) || a.file.localeCompare(b.file),
    ),
  } satisfies DocsData
})
