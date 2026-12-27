import type { DocumentationModelMaterialization } from './materialize.types'
export type { DocumentationModelMaterialization } from './materialize.types'
import type { GeneratedSdkArtifactInput } from '../artifacts'
import {
  renderEndpointSummary,
  renderParameterGroups,
  renderRequestBodyDetail,
  renderResponseGroups,
} from './content'
import type {
  DocumentationModel,
  DocumentationNode,
  DocumentationPage,
  GeneratedStructureDocumentationNode,
} from './model'
import type {
  RenderedDocsNavItem,
  RenderedDocsPage,
  RenderedDocumentationPreview,
} from './preview'

/**
 * Unique sorted for sdk documentation.
 * @param values - Input values from which the helper constructs its result.
 * @returns The `string[]` result.
 */
const uniqueSorted = (values: readonly string[]): string[] =>
  [...new Set(values)].sort((left, right) => left.localeCompare(right))

/**
 * Editable node for sdk documentation.
 * @param page - Documentation page model used for rendering or lookup.
 * @param kind - Discriminator selecting the representation or validation branch.
 * @returns The `DocumentationNode | undefined` result.
 */
const editableNode = (
  page: DocumentationPage,
  kind: DocumentationNode['kind'],
): DocumentationNode | undefined =>
  page.nodes.find((node) => node.editable && node.kind === kind)

/**
 * Structure nodes for sdk documentation.
 * @param page - Documentation page model used for rendering or lookup.
 * @returns The `GeneratedStructureDocumentationNode[]` result.
 */
const structureNodes = (
  page: DocumentationPage,
): GeneratedStructureDocumentationNode[] =>
  page.nodes.filter(
    (node): node is GeneratedStructureDocumentationNode => !node.editable,
  )

/**
 * Structure node for sdk documentation.
 * @param page - Documentation page model used for rendering or lookup.
 * @param type - Type representation used by this parser, compiler or emitter stage.
 * @returns The `GeneratedStructureDocumentationNode | undefined` result.
 */
const structureNode = (
  page: DocumentationPage,
  type: GeneratedStructureDocumentationNode['structure']['type'],
): GeneratedStructureDocumentationNode | undefined =>
  structureNodes(page).find((node) => node.structure.type === type)

/**
 * Node slot for sdk documentation.
 * @param node - Compiler or model node examined at the current traversal position.
 * @returns The `string` result.
 */
const nodeSlot = (node: GeneratedStructureDocumentationNode): string =>
  node.id.split('/generated:')[1] ?? node.structure.type

/**
 * Page operation ids for sdk documentation.
 * @param page - Documentation page model used for rendering or lookup.
 * @returns The `string[]` result.
 */
const pageOperationIds = (page: DocumentationPage): string[] =>
  uniqueSorted(page.nodes.flatMap((node) => node.sourceOperationIds))

/**
 * As markdown for sdk documentation.
 * @param lines - Ordered text lines used to assemble the rendered document.
 * @returns The `string` result.
 */
const asMarkdown = (lines: readonly string[]): string => {
  const content = lines
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
  return content ? `${content}\n` : ''
}

/**
 * Build table while retaining the sdk documentation conventions.
 * @param title - Human-readable label retained in generated documentation or metadata.
 * @param table - Documentation table model selected for Markdown rendering.
 * @returns The `string[]` result.
 */
const renderTable = (
  title: string,
  table: {
    /**
     * Columns retained by the sdk documentation contract.
     */
    columns: readonly string[]

    /**
     * Rows retained by the sdk documentation contract.
     */
    rows: readonly (readonly string[])[]
  },
): string[] => [
  `## ${title}`,
  '',
  `| ${table.columns.join(' | ')} |`,
  `| ${table.columns.map(() => '---').join(' | ')} |`,
  ...table.rows.map((row) => `| ${row.join(' | ')} |`),
  '',
]

/**
 * Build structure while retaining the sdk documentation conventions.
 * @param node - Compiler or model node examined at the current traversal position.
 * @returns The `string[]` result.
 */
const renderStructure = (
  node: GeneratedStructureDocumentationNode,
): string[] => {
  const structure = node.structure
  switch (structure.type) {
    case 'endpoint':
      return renderEndpointSummary(structure.endpoint)
    case 'parameter-table':
      return renderParameterGroups(structure.parameters)
    case 'request-body':
      return renderRequestBodyDetail(structure.requestBody)
    case 'response-table':
      return renderResponseGroups(structure.responses)
    case 'security':
      return structure.requirements.length
        ? [
            '## Authentication',
            '',
            ...structure.requirements.map((requirement) => `- ${requirement}`),
            '',
          ]
        : []
    case 'sdk-snippet':
      return [
        `## ${nodeSlot(node) === 'configuration' || nodeSlot(node) === 'sdk-configuration' ? 'SDK Configuration' : 'SDK Usage'}`,
        '',
        '```ts',
        ...structure.lines,
        '```',
        '',
      ]
    case 'schema':
      return [
        `## ${structure.name}`,
        '',
        ...(Array.isArray(structure.schema)
          ? structure.schema.map((name) => `- ${String(name)}`)
          : [`\`\`\`json`, JSON.stringify(structure.schema, null, 2), '```']),
        '',
      ]
    case 'examples':
      return [
        '## Examples',
        '',
        ...structure.examples.flatMap((example) => [
          ...(example.summary ? [`${example.summary}`, ''] : []),
          '```json',
          JSON.stringify(example.value, null, 2),
          '```',
          '',
        ]),
      ]
    case 'table':
      return renderTable(nodeSlot(node), structure.table)
  }
}

/**
 * Build page while retaining the sdk documentation conventions.
 * @param page - Documentation page model used for rendering or lookup.
 * @returns The `string` result.
 */
const renderPage = (page: DocumentationPage): string => {
  const lines = [`# ${page.title}`, '']
  const summary = editableNode(page, 'summary')
  const description = editableNode(page, 'description')

  if (summary?.markdown && summary.markdown !== page.title) {
    lines.push(summary.markdown, '')
  }
  if (description?.markdown) {
    lines.push(description.markdown, '')
  }

  structureNodes(page).forEach((node) => lines.push(...renderStructure(node)))
  return asMarkdown(lines)
}

/**
 * Standard operation path for sdk documentation.
 * @param page - Documentation page model used for rendering or lookup.
 * @returns The `string` result.
 */
const standardOperationPath = (page: DocumentationPage): string => {
  const sourcePath = page.sourceArtifactPath ?? ''
  if (sourcePath.startsWith('docs/reference/(api)/')) {
    return sourcePath
      .replace(/^docs\/reference\/\(api\)\//, 'docs/')
      .replace(/\.mdx$/, '.md')
  }

  return `docs/${page.id.replace(/^operation-/, '')}.md`
}

/**
 * Reference operation path for sdk documentation.
 * @param page - Documentation page model used for rendering or lookup.
 * @returns The `string` result.
 */
const referenceOperationPath = (page: DocumentationPage): string => {
  if (page.sourceArtifactPath?.startsWith('docs/reference/')) {
    return page.sourceArtifactPath
  }

  return `docs/reference/(api)/${page.id.replace(/^operation-/, '')}.mdx`
}

/**
 * Artifact source locations for sdk documentation.
 * @param artifactPath - Relative artifact path used for manifest identity and lookup.
 * @param sourceOperationIds - Original operation identifiers before generated name allocation.
 * @returns The `readonly GenerationIssueSourceLocation[] | undefined` result.
 */
const artifactSourceLocations = (
  artifactPath: string,
  sourceOperationIds: readonly string[],
): GeneratedSdkArtifactInput['sourceLocations'] =>
  sourceOperationIds.map((operationId) => ({
    artifactPath,
    kind: 'operation',
    operationId,
    operationName: operationId,
  }))

/**
 * Build artifact while retaining the sdk documentation conventions.
 * @param artifactPath - Relative artifact path used for manifest identity and lookup.
 * @param content - Exact text or bytes consumed by this boundary.
 * @param sourceOperationIds - Original operation identifiers before generated name allocation.
 * @returns The `GeneratedSdkArtifactInput` result.
 */
const createArtifact = (
  artifactPath: string,
  content: string,
  sourceOperationIds: readonly string[],
): GeneratedSdkArtifactInput => ({
  content,
  kind: 'documentation',
  path: artifactPath,
  publishable: false,
  sourceLocations: artifactSourceLocations(artifactPath, sourceOperationIds),
})

/**
 * Reference operation frontmatter for sdk documentation.
 * @param page - Documentation page model used for rendering or lookup.
 * @returns The `string[]` result.
 */
const referenceOperationFrontmatter = (page: DocumentationPage): string[] => {
  const description = editableNode(page, 'description')?.markdown
  return [
    '---',
    `title: ${JSON.stringify(page.title)}`,
    ...(description ? [`description: ${JSON.stringify(description)}`] : []),
    '---',
    '',
  ]
}

/**
 * Page artifact paths for sdk documentation.
 * @param page - Documentation page model used for rendering or lookup.
 * @returns The `string[]` result.
 */
const pageArtifactPaths = (page: DocumentationPage): string[] => {
  if (page.id === 'overview') {
    return ['docs/overview.md', 'docs/reference/index.mdx']
  }
  if (page.id === 'sdk-configuration') {
    return ['docs/sdk-configuration.md', 'docs/reference/sdk-configuration.mdx']
  }
  if (page.kind === 'operation') {
    return [standardOperationPath(page), referenceOperationPath(page)]
  }
  return page.sourceArtifactPath ? [page.sourceArtifactPath] : []
}

/**
 * Build meta artifact while retaining the sdk documentation conventions.
 * @param path - Logical path resolved under this operation’s existing path rules.
 * @param pages - Documentation pages retained in navigation order.
 * @param sourceOperationIds - Original operation identifiers before generated name allocation.
 * @param metadata - Package or artifact metadata retained at the public boundary.
 * @returns The `GeneratedSdkArtifactInput` result.
 */
const createMetaArtifact = (
  path: string,
  pages: readonly string[],
  sourceOperationIds: readonly string[],
  metadata: {
    /**
     * Description retained by the sdk documentation contract.
     */
    description?: string

    /**
     * Title retained by the sdk documentation contract.
     */
    title?: string
  } = {},
): GeneratedSdkArtifactInput =>
  createArtifact(
    path,
    `${JSON.stringify(
      {
        ...(metadata.title ? { title: metadata.title } : {}),
        ...(metadata.description ? { description: metadata.description } : {}),
        pages: [...pages],
      },
      null,
      2,
    )}\n`,
    sourceOperationIds,
  )

/**
 * Operation pages for sdk documentation.
 * @param model - Generator model retaining schema metadata and reference identities.
 * @returns The `DocumentationPage[]` result.
 */
const operationPages = (model: DocumentationModel): DocumentationPage[] =>
  model.pages.filter((page) => page.kind === 'operation')

/**
 * Tag pages for sdk documentation.
 * @param model - Generator model retaining schema metadata and reference identities.
 * @returns The `DocumentationPage[]` result.
 */
const tagPages = (model: DocumentationModel): DocumentationPage[] =>
  model.pages.filter((page) => page.kind === 'tag')

/**
 * Build artifacts while retaining the sdk documentation conventions.
 * @param model - Generator model retaining schema metadata and reference identities.
 * @param sourceOperationIdsByPath - Original operation identifiers indexed by method/path identity.
 * @returns The `GeneratedSdkArtifactInput[]` result.
 */
const createArtifacts = (
  model: DocumentationModel,
  sourceOperationIdsByPath: Map<string, string[]>,
): GeneratedSdkArtifactInput[] => {
  const artifacts: GeneratedSdkArtifactInput[] = []

  /**
   * Add page artifact for sdk documentation.
   * @param page - Documentation page model used for rendering or lookup.
   * @param path - Logical path resolved under this operation’s existing path rules.
   * @returns Completion after the synchronous state change or validation.
   */
  const addPageArtifact = (page: DocumentationPage, path: string): void => {
    const sourceOperationIds = pageOperationIds(page)
    const content =
      path.endsWith('.mdx') && page.kind === 'operation'
        ? asMarkdown([...referenceOperationFrontmatter(page), renderPage(page)])
        : renderPage(page)
    artifacts.push(createArtifact(path, content, sourceOperationIds))
    sourceOperationIdsByPath.set(path, sourceOperationIds)
  }

  model.pages.forEach((page) => {
    pageArtifactPaths(page).forEach((path) => addPageArtifact(page, path))
  })

  const operations = operationPages(model)
  const tags = tagPages(model)

  /**
   * All operation ids for sdk documentation.
   */
  const allOperationIds = uniqueSorted(
    operations.flatMap((page) => pageOperationIds(page)),
  )

  /**
   * Tag slugs for sdk documentation.
   */
  const tagSlugs = tags.map((page) => page.id.replace(/^tag-/, ''))

  const referencePages = [
    'index',
    'sdk-configuration',
    '---API Reference---',
    '...(api)',
  ]
  artifacts.push(
    createMetaArtifact(
      'docs/reference/meta.json',
      referencePages,
      allOperationIds,
    ),
    createMetaArtifact(
      'docs/reference/(api)/meta.json',
      tagSlugs,
      allOperationIds,
    ),
  )
  sourceOperationIdsByPath.set('docs/reference/meta.json', allOperationIds)
  sourceOperationIdsByPath.set(
    'docs/reference/(api)/meta.json',
    allOperationIds,
  )

  tags.forEach((tag) => {
    const tagOperationIds = pageOperationIds(tag)

    /**
     * Tag operation pages for sdk documentation.
     */
    const tagOperationPages = operations.filter((page) =>
      pageOperationIds(page).some((operationId) =>
        tagOperationIds.includes(operationId),
      ),
    )
    const tagSlug = tag.id.replace(/^tag-/, '')

    /**
     * Operation names for sdk documentation.
     */
    const operationNames = [...tagOperationPages]
      .sort((left, right) =>
        referenceOperationPath(left).localeCompare(
          referenceOperationPath(right),
        ),
      )
      .map((page) =>
        referenceOperationPath(page)
          .replace(/^.*\//, '')
          .replace(/\.mdx$/, ''),
      )
    const path = `docs/reference/(api)/${tagSlug}/meta.json`
    const tagDescription = editableNode(tag, 'description')
    artifacts.push(
      createMetaArtifact(path, operationNames, tagOperationIds, {
        ...(tagDescription?.markdown
          ? { description: tagDescription.markdown }
          : {}),
        title: tag.title,
      }),
    )
    sourceOperationIdsByPath.set(path, tagOperationIds)
  })

  return artifacts
}

/**
 * Operation content for sdk documentation.
 * @param page - Documentation page model used for rendering or lookup.
 * @returns The `Record<string, unknown>` result.
 */
const operationContent = (page: DocumentationPage): Record<string, unknown> => {
  const endpoint = structureNode(page, 'endpoint')?.structure
  const parameterTable = structureNode(page, 'parameter-table')?.structure
  const requestBody = structureNode(page, 'request-body')?.structure
  const responseTable = structureNode(page, 'response-table')?.structure
  const security = structureNode(page, 'security')?.structure
  const sdkUsage = structureNodes(page).find(
    (node) =>
      node.structure.type === 'sdk-snippet' && nodeSlot(node) === 'sdk-usage',
  )?.structure
  const endpointDetail =
    endpoint?.type === 'endpoint' ? endpoint.endpoint : undefined
  const parameters =
    parameterTable?.type === 'parameter-table' ? parameterTable.parameters : []
  const responses =
    responseTable?.type === 'response-table' ? responseTable.responses : []
  return {
    description: editableNode(page, 'description')?.markdown ?? '',
    endpoint: endpointDetail,
    method: endpointDetail?.method,
    parameterGroups:
      parameterTable?.type === 'parameter-table'
        ? parameterTable.groups
        : { optional: [], required: [] },
    parameters,
    path: endpointDetail?.path,
    requestBody:
      requestBody?.type === 'request-body'
        ? requestBody.requestBody
        : undefined,
    responseGroups:
      responseTable?.type === 'response-table'
        ? responseTable.groups
        : { empty: [], errors: [], success: [] },
    responses,
    security: security?.type === 'security' ? security.requirements : [],
    sdkMethod: endpointDetail?.sdkMethod,
    sdkUsage: sdkUsage?.type === 'sdk-snippet' ? sdkUsage.lines : [],
    summary: editableNode(page, 'summary')?.markdown ?? '',
    tag: endpointDetail?.tag,
  }
}

/**
 * Page content for sdk documentation.
 * @param page - Documentation page model used for rendering or lookup.
 * @returns The `unknown` result.
 */
const pageContent = (page: DocumentationPage): unknown => {
  if (page.kind === 'operation') {
    return operationContent(page)
  }

  if (page.kind === 'tag') {
    return {
      description: editableNode(page, 'description')?.markdown ?? '',
      nodes: page.nodes,
      title: page.title,
    }
  }

  return {
    description: editableNode(page, 'description')?.markdown,
    nodes: page.nodes,
    summary: editableNode(page, 'summary')?.markdown,
    title: page.title,
  }
}

/**
 * Clone navigation for sdk documentation.
 * @param items - Input collection whose members are selected or transformed by this helper.
 * @returns The `RenderedDocsNavItem[]` result.
 */
const cloneNavigation = (
  items: readonly RenderedDocsNavItem[],
): RenderedDocsNavItem[] =>
  items.map((item) => ({
    ...item,
    ...(item.children ? { children: cloneNavigation(item.children) } : {}),
  }))

/**
 * Build preview pages while retaining the sdk documentation conventions.
 * @param model - Generator model retaining schema metadata and reference identities.
 * @returns The `RenderedDocsPage[]` result.
 */
const createPreviewPages = (model: DocumentationModel): RenderedDocsPage[] =>
  model.pages.map((page) => ({
    content: pageContent(page),
    id: page.id,
    kind: page.kind,
    ...(page.operationId ? { operationId: page.operationId } : {}),
    ...(page.sourceArtifactPath
      ? { sourceArtifactPath: page.sourceArtifactPath }
      : {}),
    title: page.title,
  }))

/**
 * Materialize documentation model for sdk documentation.
 * @param model - Generator model retaining schema metadata and reference identities.
 * @returns The `DocumentationModelMaterialization` result.
 */
export const materializeDocumentationModel = (
  model: DocumentationModel,
): DocumentationModelMaterialization => {
  if (model.generatedOutput) {
    const navigation = cloneNavigation(model.generatedOutput.preview.navigation)

    /**
     * Pages for sdk documentation.
     */
    const pages = model.generatedOutput.preview.pages.map((page) => ({
      ...page,
    }))

    /**
     * Overview for sdk documentation.
     */
    const overview = pages.find((page) => page.id === 'overview')

    return {
      artifacts: [...model.generatedOutput.artifacts],
      navigation,
      pages,
      preview: {
        navigation,
        ...(overview ? { overview } : {}),
        pages,
        sourceArtifactPaths: [
          ...model.generatedOutput.preview.sourceArtifactPaths,
        ],
      },
      sourceOperationIdsByPath: new Map(
        [...model.generatedOutput.sourceOperationIdsByPath].map(
          ([path, operationIds]) => [path, [...operationIds]],
        ),
      ),
    }
  }

  const sourceOperationIdsByPath = new Map<string, string[]>()
  const artifacts = createArtifacts(model, sourceOperationIdsByPath)
  const navigation = cloneNavigation(model.navigation)
  const pages = createPreviewPages(model)

  /**
   * Overview for sdk documentation.
   */
  const overview = pages.find((page) => page.id === 'overview')

  return {
    artifacts,
    navigation,
    pages,
    preview: {
      navigation,
      ...(overview ? { overview } : {}),
      pages,
      sourceArtifactPaths: artifacts
        .map((artifact) => artifact.path)
        .sort((left, right) => left.localeCompare(right)),
    },
    sourceOperationIdsByPath,
  }
}
