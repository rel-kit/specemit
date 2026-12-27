import { mkdtemp, readFile, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import { describe, expect, it } from 'bun:test'

import { createClient, createDocumentationModel } from '../../..'
import type {
  DocumentationNode,
  GeneratedStructureDocumentationNode,
} from '../../..'

/**
 * Package root used by SDK generation.
 */
const packageRoot = path.resolve(import.meta.dir, '..', '..', '..', '..')

/**
 * Fixture path used by SDK generation.
 */
const fixturePath = path.resolve(
  packageRoot,
  'fixtures/upload-docs-demo-v3.json',
)

/**
 * Read fixture for SDK generation.
 * @returns A Promise resolving to `Record<string, unknown>`; rejections retain the boundary's error translation.
 */
const readFixture = async (): Promise<Record<string, unknown>> =>
  JSON.parse(await readFile(fixturePath, 'utf8')) as Record<string, unknown>

/**
 * Find node for SDK generation.
 * @param nodes - Nodes selected for ordered transformation or emission.
 * @param predicate - Pure selection rule applied to each candidate.
 * @returns The `DocumentationNode` result.
 */
const findNode = (
  nodes: readonly DocumentationNode[],
  predicate: (node: DocumentationNode) => boolean,
): DocumentationNode => {
  const node = nodes.find(predicate)
  if (!node) {
    throw new Error('Expected documentation model node')
  }
  return node
}

/**
 * Find structure for SDK generation.
 * @param nodes - Nodes selected for ordered transformation or emission.
 * @param type - Type representation used by this parser, compiler or emitter stage.
 * @returns The `GeneratedStructureDocumentationNode` result.
 */
const findStructure = (
  nodes: readonly DocumentationNode[],
  type: GeneratedStructureDocumentationNode['structure']['type'],
): GeneratedStructureDocumentationNode => {
  /**
   * Node for SDK generation.
   */
  const node = findNode(
    nodes,
    (candidate) =>
      candidate.kind === 'generated-structure' &&
      candidate.structure.type === type,
  )
  if (node.kind !== 'generated-structure') {
    throw new Error('Expected generated documentation structure')
  }
  return node
}

describe('documentation model generation', () => {
  it('builds one stable semantic model from the parsed client and OpenAPI source', async () => {
    const outputPath = await mkdtemp(
      path.join(os.tmpdir(), 'specemit-docs-model-'),
    )

    try {
      const openApi = await readFixture()
      const paths = openApi.paths as Record<string, Record<string, unknown>>
      const reportOperation = paths['/projects/{projectId}/reports']
        ?.post as Record<string, unknown>
      reportOperation.summary = '  Create\r\nreport  '
      reportOperation.description =
        '  Starts a\r\n\r\n report\tgeneration job for a project.  '

      /**
       * Report parameter for SDK generation.
       */
      const reportParameter = (
        reportOperation.parameters as Array<Record<string, unknown>>
      ).find((parameter) => parameter.name === 'projectId')
      if (!reportParameter) {
        throw new Error('Expected report projectId parameter')
      }
      reportParameter.description = '  project\r\n identifier\t '
      ;(reportOperation.requestBody as Record<string, unknown>).description =
        '  Submit\t report\n details.  '
      ;(reportOperation.responses as Record<string, Record<string, unknown>>)[
        '202'
      ].description = '  Report\r\n job\taccepted.  '
      const [client] = await createClient({
        client: 'fetch',
        includeTests: false,
        input: openApi,
        output: {
          format: false,
          lint: false,
          path: outputPath,
        },
        outputLanguage: 'typescript',
        package: {
          name: '@demo/docs-model-sdk',
          private: true,
        },
        services: {
          asClass: false,
          export: true,
          operationId: true,
        },
      })

      if (!client) {
        throw new Error('Expected parsed client')
      }

      const model = createDocumentationModel({
        client,
        config: {
          client: { name: 'fetch' },
          name: undefined,
          output: { format: false, lint: false, path: outputPath },
        },
        openApi,
      })

      expect(model.navigation.map((item) => item.title)).toEqual([
        'Overview',
        'SDK Overview',
        'Projects',
        'Reports',
      ])
      expect(model.pages.map((page) => page.id)).toEqual([
        'overview',
        'sdk-configuration',
        'tag-projects',
        'tag-reports',
        'operation-listProjects',
        'operation-getProject',
        'operation-createProjectReport',
      ])

      /**
       * Operation for SDK generation.
       */
      const operation = model.pages.find(
        (page) => page.operationId === 'createProjectReport',
      )
      if (!operation) {
        throw new Error('Expected operation page')
      }

      expect(operation.title).toBe('Create report')
      expect(operation.sourceArtifactPath).toBe(
        'docs/reference/(api)/reports/create-project-report.mdx',
      )
      expect(
        findNode(
          operation.nodes,
          (node) => node.id === 'page:operation:createProjectReport/title',
        ),
      ).toMatchObject({
        editable: true,
        kind: 'title',
        markdown: 'Create report',
      })
      expect(
        findNode(
          operation.nodes,
          (node) =>
            node.id === 'page:operation:createProjectReport/description',
        ),
      ).toMatchObject({
        editable: true,
        kind: 'description',
        markdown: 'Starts a report generation job for a project.',
        sourceOperationIds: ['createProjectReport'],
      })
      expect(
        findNode(
          operation.nodes,
          (node) => node.id === 'page:operation:createProjectReport/summary',
        ),
      ).toMatchObject({
        editable: true,
        kind: 'summary',
        markdown: 'Create report',
      })
      expect(
        operation.nodes
          .filter((node) => node.editable)
          .map((node) => node.kind),
      ).toEqual(['title', 'summary', 'description'])
      expect(
        findStructure(operation.nodes, 'endpoint').structure,
      ).toMatchObject({
        endpoint: {
          method: 'POST',
          path: '/projects/{projectId}/reports',
          sdkMethod: 'sdk.projects.reports.createProjectReport',
          tag: 'Reports',
        },
      })
      expect(
        findStructure(operation.nodes, 'parameter-table').structure,
      ).toMatchObject({
        parameters: expect.arrayContaining([
          expect.objectContaining({ name: 'projectId', in: 'path' }),
        ]),
      })
      expect(
        findStructure(operation.nodes, 'request-body').structure,
      ).toMatchObject({
        requestBody: expect.objectContaining({
          mediaTypes: ['application/json'],
          required: true,
        }),
      })
      expect(
        findStructure(operation.nodes, 'response-table').structure,
      ).toMatchObject({
        responses: expect.arrayContaining([
          expect.objectContaining({ status: '202' }),
          expect.objectContaining({ status: '422' }),
        ]),
      })
    } finally {
      await rm(outputPath, { force: true, recursive: true })
    }
  })
})
