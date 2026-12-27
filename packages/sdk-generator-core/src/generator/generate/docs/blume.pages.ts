/**
 * Page rendering for the Blume materializer: a model page becomes frontmatter
 * (title, summary as description) plus its description and structures; tags
 * are collected from the model's navigation with the file placement of every
 * operation (slugs from the model's artifact paths); the tag pages and the API
 * Reference landing page list their operations and tags with links.
 */
import { escapeMdx, frontmatter } from './blume.mdx'
import { renderBlumeStructure } from './blume.render'
import { renderTable } from './blume.render.table'
import type { BlumeTagSection } from './blume.types'
import type { DocumentationModel, DocumentationPage } from './model'

/**
 * Turn an identifier into a URL slug.
 * @param value - Identifier or title.
 * @returns Lower-case words joined by hyphens, or `page` when nothing remains.
 */
const slugify = (value: string): string =>
  value
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'page'

/**
 * The file name (without extension) of a model artifact path.
 * @param path - `sourceArtifactPath` from the model, if any.
 * @returns The last segment without its extension, or `undefined`.
 */
const artifactSlug = (path: string | undefined): string | undefined =>
  path
    ?.split('/')
    .pop()
    ?.replace(/\.mdx?$/, '') || undefined

/**
 * The node slot of a generated node id (`operation-x/generated:sdk-usage` → `sdk-usage`).
 * @param id - Node id.
 * @returns The slot, or the whole id when it has none.
 */
const nodeSlot = (id: string): string => id.split('generated:').pop() ?? id

/**
 * Render a model page as MDX: frontmatter from its title and summary, then its
 * description and structures.
 * @param page - Model page.
 * @param title - Title to use instead of the page's own.
 * @param skipSlots - Structure slots replaced by the caller.
 * @returns MDX lines.
 */
export const renderModelPage = (
  page: DocumentationPage,
  title: string,
  skipSlots: ReadonlySet<string> = new Set(),
): string[] => {
  const text = (kind: string) =>
    page.nodes.find((node) => node.kind === kind)?.markdown.trim() || undefined
  const summary = text('summary')
  const description = text('description')
  return [
    ...frontmatter([
      ['title', title],
      ['description', summary !== title ? summary : undefined],
    ]),
    ...(description && description !== summary
      ? [escapeMdx(description), '']
      : []),
    ...page.nodes.flatMap((node) =>
      node.kind === 'generated-structure' && !skipSlots.has(nodeSlot(node.id))
        ? renderBlumeStructure(node.structure, nodeSlot(node.id))
        : [],
    ),
  ]
}

/**
 * Collect tag sections from the model's navigation.
 * @param model - Documentation model.
 * @returns Tags with their operation pages and file placements.
 */
export const tagSections = (model: DocumentationModel): BlumeTagSection[] => {
  const byId = new Map(model.pages.map((page) => [page.id, page]))
  return model.navigation.flatMap((item) => {
    const page = byId.get(item.id)
    if (page?.kind !== 'tag') return []
    const slug =
      artifactSlug(page.sourceArtifactPath) ??
      slugify(item.id.replace(/^tag-/, ''))
    const operations = (item.children ?? []).flatMap((child) => {
      const operation = byId.get(child.id)
      if (!operation) return []
      const opSlug =
        artifactSlug(operation.sourceArtifactPath) ??
        slugify(operation.operationId ?? child.id)
      return [
        {
          page: operation,
          placement: { slug: opSlug, path: `reference/${slug}/${opSlug}.mdx` },
        },
      ]
    })
    return [{ page, slug, operations }]
  })
}

/**
 * Render a tag page with a linked table of its operations.
 * @param section - Tag section.
 * @returns MDX lines.
 */
export const renderTagPage = (section: BlumeTagSection): string[] => [
  ...renderModelPage(section.page, section.page.title, new Set(['operations'])),
  '## Operations',
  '',
  ...renderTable({
    columns: ['Operation', 'Method', 'Path'],
    rows: section.operations.map(({ page, placement }) => {
      const endpoint = page.nodes.find(
        (n) =>
          n.kind === 'generated-structure' && n.structure.type === 'endpoint',
      )
      const detail =
        endpoint?.kind === 'generated-structure' &&
        endpoint.structure.type === 'endpoint'
          ? endpoint.structure.endpoint
          : undefined
      return [
        `[${page.title}](/reference/${section.slug}/${placement.slug})`,
        `\`${detail?.method ?? ''}\``,
        `\`${detail?.path ?? ''}\``,
      ]
    }),
  }),
]

/**
 * Render the API Reference landing page listing every tag.
 * @param sections - Tag sections.
 * @returns MDX lines.
 */
export const renderReferenceIndex = (
  sections: ReadonlyArray<BlumeTagSection>,
): string[] => [
  ...frontmatter([
    ['title', 'API Reference'],
    ['description', 'Every operation, grouped by tag.'],
  ]),
  ...renderTable({
    columns: ['Tag', 'Operations'],
    rows: sections.map((s) => [
      `[${s.page.title}](/reference/${s.slug})`,
      String(s.operations.length),
    ]),
  }),
]
