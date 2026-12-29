import { mkdtemp, readFile, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import { describe, expect, it } from 'bun:test'

import { createClient } from '../../..'
import { createUploadPreviewArtifacts } from '../artifacts'
import {
  createDocumentationSourceOperationIndex,
  createRenderedDocsPreview,
} from '../docs'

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
 * Petstore fixture path used by SDK generation.
 */
const petstoreFixturePath = path.resolve(
  packageRoot,
  'fixtures/petstore-v3.json',
)

/**
 * Articles fixture path used by SDK generation.
 */
const articlesFixturePath = path.resolve(
  packageRoot,
  'fixtures/articles-v3.json',
)

/**
 * Read json fixture for SDK generation.
 * @param filePath - Filesystem path of the source or artifact handled by this operation.
 * @returns A Promise resolving to `Record<string, unknown>`; rejections retain the boundary's error translation.
 */
const readJsonFixture = async (
  filePath: string,
): Promise<Record<string, unknown>> =>
  JSON.parse(await readFile(filePath, 'utf8')) as Record<string, unknown>

/**
 * Partner callback open api used by SDK generation.
 */
const partnerCallbackOpenApi = {
  openapi: '3.1.0',
  info: {
    title: 'Partner Auth API',
    version: '1.0.0',
  },
  paths: {
    '/api/loginpartnercb': {
      post: {
        tags: ['Partner'],
        summary: 'Partner callback endpoint to receive authentication status.',
        operationId: 'c123b55365ad7b30f1aed011d0021a38',
        requestBody: {
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['response'],
                properties: {
                  response: {
                    type: 'string',
                  },
                },
              },
            },
          },
        },
        responses: {
          '204': {
            description: 'Partner callback processed successfully',
          },
          '422': {
            description: 'Validation errors',
          },
        },
      },
    },
  },
} as const

/**
 * Mixed auth open api used by SDK generation.
 */
const mixedAuthOpenApi = {
  openapi: '3.1.0',
  info: {
    title: 'Mixed Auth API',
    version: '1.0.0',
  },
  security: [
    {
      queryKey: [],
    },
  ],
  paths: {
    '/bearer': {
      get: {
        operationId: 'getBearerResource',
        responses: {
          '200': {
            description: 'OK',
          },
        },
        security: [
          {
            bearerAuth: [],
          },
        ],
        summary: 'Bearer resource',
      },
    },
    '/cookie': {
      get: {
        operationId: 'getCookieResource',
        parameters: [
          {
            in: 'cookie',
            name: 'tracking_id',
            required: false,
            schema: {
              type: 'string',
            },
          },
        ],
        responses: {
          '200': {
            description: 'OK',
          },
        },
        security: [
          {
            cookieKey: [],
          },
        ],
        summary: 'Cookie resource',
      },
    },
    '/global': {
      get: {
        operationId: 'getGlobalResource',
        responses: {
          '200': {
            description: 'OK',
          },
        },
        summary: 'Global resource',
      },
    },
    '/header': {
      get: {
        operationId: 'getHeaderResource',
        parameters: [
          {
            in: 'header',
            name: 'X-Tenant-ID',
            required: true,
            schema: {
              type: 'string',
            },
          },
        ],
        responses: {
          '200': {
            description: 'OK',
          },
        },
        security: [
          {
            headerKey: [],
          },
        ],
        summary: 'Header resource',
      },
    },
    '/public': {
      get: {
        operationId: 'getPublicResource',
        responses: {
          '200': {
            description: 'OK',
          },
        },
        security: [],
        summary: 'Public resource',
      },
    },
  },
  components: {
    securitySchemes: {
      bearerAuth: {
        bearerFormat: 'JWT',
        scheme: 'bearer',
        type: 'http',
      },
      cookieKey: {
        in: 'cookie',
        name: 'session_id',
        type: 'apiKey',
      },
      headerKey: {
        in: 'header',
        name: 'X-API-Key',
        type: 'apiKey',
      },
      queryKey: {
        in: 'query',
        name: 'access_token',
        type: 'apiKey',
      },
    },
  },
} as const

/**
 * Reserved verb open api used by SDK generation.
 */
const reservedVerbOpenApi = {
  openapi: '3.1.0',
  info: {
    title: 'Reserved Verb API',
    version: '1.0.0',
  },
  paths: {
    '/tools/{toolId}': {
      get: {
        tags: ['Tools'],
        operationId: 'get',
        parameters: [
          {
            in: 'path',
            name: 'toolId',
            required: true,
            schema: {
              type: 'string',
            },
          },
        ],
        responses: {
          '200': {
            description: 'OK',
          },
        },
        summary: 'Get tool',
      },
      post: {
        tags: ['Tools'],
        operationId: 'post',
        requestBody: {
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  name: {
                    type: 'string',
                  },
                },
              },
            },
          },
        },
        responses: {
          '201': {
            description: 'Created',
          },
        },
        summary: 'Create tool',
      },
    },
  },
} as const

/**
 * Form request open api used by SDK generation.
 */
const formRequestOpenApi = {
  openapi: '3.1.0',
  info: {
    title: 'Form Request API',
    version: '1.0.0',
  },
  paths: {
    '/files/avatar': {
      post: {
        operationId: 'uploadAvatar',
        tags: ['Files'],
        requestBody: {
          required: true,
          content: {
            'multipart/form-data': {
              example: {
                description: 'Profile',
                file: 'avatar.png',
              },
              schema: {
                type: 'object',
                properties: {
                  description: {
                    type: 'string',
                  },
                  file: {
                    format: 'binary',
                    type: 'string',
                  },
                },
                required: ['file'],
              },
            },
          },
        },
        responses: {
          '200': {
            description: 'OK',
          },
        },
        summary: 'Upload avatar',
      },
    },
    '/files/profile': {
      put: {
        operationId: 'updateProfile',
        tags: ['Files'],
        requestBody: {
          required: true,
          content: {
            'multipart/form-data': {
              schema: {
                type: 'object',
                properties: {
                  avatar: {
                    format: 'binary',
                    type: 'string',
                  },
                },
              },
            },
            'application/json': {
              example: {
                displayName: 'Ada',
              },
              schema: {
                type: 'object',
                properties: {
                  displayName: {
                    type: 'string',
                  },
                },
                required: ['displayName'],
              },
            },
          },
        },
        responses: {
          '200': {
            description: 'OK',
          },
        },
        summary: 'Update profile',
      },
    },
    '/sessions': {
      post: {
        operationId: 'createSession',
        tags: ['Sessions'],
        requestBody: {
          required: true,
          content: {
            'application/x-www-form-urlencoded': {
              example: {
                password: 'secret',
                username: 'user',
              },
              schema: {
                type: 'object',
                properties: {
                  password: {
                    type: 'string',
                  },
                  username: {
                    type: 'string',
                  },
                },
                required: ['username', 'password'],
              },
            },
          },
        },
        responses: {
          '200': {
            description: 'OK',
          },
        },
        summary: 'Create session',
      },
    },
  },
} as const

/**
 * Build rendered docs output while retaining the SDK generation conventions.
 * @param input - Input accepted by this domain boundary; normalization and validation follow the declared contract.
 * @param generatedClient - Generator result containing parsed models, operations and artifacts.
 * @returns A Promise resolving to the declared result after owned asynchronous work completes.
 */
const generateRenderedDocsOutput = async (
  input: string | Record<string, unknown> = fixturePath,
  generatedClient: 'axios' | 'fetch' = 'fetch',
) => {
  const outputPath = await mkdtemp(
    path.join(os.tmpdir(), 'specemit-upload-preview-'),
  )
  const openApi =
    typeof input === 'string' ? await readJsonFixture(input) : input

  try {
    const [client] = await createClient({
      client: generatedClient,
      includeTests: false,
      input: openApi,
      output: {
        format: false,
        lint: false,
        path: outputPath,
      },
      outputLanguage: 'typescript',
      package: {
        name: '@demo/atlas-preview-sdk',
        private: true,
      },
      services: {
        asClass: false,
        export: true,
        operationId: true,
      },
    })

    if (!client?.generatedArtifacts) {
      throw new Error('Expected SDK generator to collect artifacts')
    }

    const artifacts = createUploadPreviewArtifacts({
      artifacts: client.generatedArtifacts,
      sourceOperationIdsByPath: createDocumentationSourceOperationIndex(
        openApi,
        client,
      ),
    })

    return {
      artifacts,
      client,
      preview: createRenderedDocsPreview({
        artifacts,
        clientName: generatedClient,
        openApi,
      }),
    }
  } finally {
    await rm(outputPath, { force: true, recursive: true })
  }
}

describe('upload docs rendered preview generation', () => {
  it('creates overview, navigation, operation pages, examples, responses, media types, and security notes', async () => {
    const { artifacts, preview } = await generateRenderedDocsOutput()

    /**
     * Resource for SDK generation.
     */
    const resource = artifacts.find(
      (artifact) =>
        artifact.kind === 'sdk' && artifact.content.includes('@example'),
    )

    expect(preview.overview?.title).toBe('Atlas Upload Demo API')
    expect(resource?.content).toMatch(
      /\n\s+\* @example\n\s+\* ```ts\n\s+\* const result = await /,
    )
    expect(preview.overview?.kind).toBe('overview')
    expect(preview.overview?.sourceArtifactPath).toBe(
      'docs/reference/index.mdx',
    )
    expect(preview.overview?.content).toMatchObject({
      artifactCategories: expect.arrayContaining([
        expect.objectContaining({
          count: expect.any(Number),
          kind: 'sdk',
          label: 'SDK files',
        }),
        expect.objectContaining({
          count: expect.any(Number),
          kind: 'docs',
          label: 'Documentation',
        }),
      ]),
      nextReads: expect.arrayContaining([
        expect.objectContaining({
          pageId: 'operation-getProject',
          path: '#operation-getProject',
          title: 'Get project',
        }),
      ]),
      operationGroups: [
        expect.objectContaining({
          firstOperationId: 'getProject',
          name: 'Projects',
          operationCount: 2,
          path: '#tag-projects',
          sdkNamespaces: ['sdk.projects.*'],
        }),
        expect.objectContaining({
          firstOperationId: 'createProjectReport',
          name: 'Reports',
          operationCount: 1,
          path: '#tag-reports',
          sdkNamespaces: ['sdk.projects.reports.*'],
        }),
      ],
    })
    const overviewContent = preview.overview?.content as {
      /**
       * Generation flow retained by the SDK generation contract.
       */
      generationFlow?: string | undefined
    }
    expect(overviewContent.generationFlow).toContain(
      'contract["OpenAPI contract"] --> model["Parsed API model"]',
    )
    expect(overviewContent.generationFlow).toContain(
      'groups --> group_0["Projects (2 ops)"]',
    )
    expect(overviewContent.generationFlow).toContain(
      'group_0 --> group_0_sdk["sdk.projects.*"]',
    )
    expect(preview.navigation.map((item) => item.title)).toEqual([
      'Overview',
      'SDK Overview',
      'Projects',
      'Reports',
    ])

    /**
     * Project nav for SDK generation.
     */
    const projectNav = preview.navigation.find(
      (item) => item.title === 'Projects',
    )
    expect(projectNav?.children?.map((item) => item.operationId)).toEqual([
      'listProjects',
      'getProject',
    ])

    /**
     * List projects for SDK generation.
     */
    const listProjects = preview.pages.find(
      (page) => page.operationId === 'listProjects',
    )
    expect(listProjects?.title).toBe('List projects')
    expect(listProjects?.sourceArtifactPath).toBe(
      'docs/reference/(api)/projects/list-projects.mdx',
    )
    expect(listProjects?.content).toMatchObject({
      method: 'GET',
      path: '/projects',
      parameters: [
        {
          in: 'query',
          name: 'limit',
          required: false,
        },
        {
          in: 'query',
          name: 'cursor',
          required: false,
        },
      ],
      responses: expect.arrayContaining([
        expect.objectContaining({
          mediaTypes: ['application/json'],
          status: '200',
        }),
      ]),
      security: ['bearerAuth: Authorization: Bearer <token>'],
      tag: 'Projects',
    })

    /**
     * Build report while retaining the SDK generation conventions.
     */
    const createReport = preview.pages.find(
      (page) => page.operationId === 'createProjectReport',
    )
    expect(createReport?.content).toMatchObject({
      endpoint: {
        method: 'POST',
        path: '/projects/{projectId}/reports',
        sdkMethod: 'sdk.projects.reports.createProjectReport',
        tag: 'Reports',
      },
      method: 'POST',
      parameterGroups: {
        optional: [],
        required: expect.arrayContaining([
          expect.objectContaining({
            in: 'path',
            name: 'projectId',
          }),
        ]),
      },
      path: '/projects/{projectId}/reports',
      responseGroups: {
        empty: [],
        errors: expect.arrayContaining([
          expect.objectContaining({
            status: '422',
          }),
        ]),
        success: expect.arrayContaining([
          expect.objectContaining({
            status: '202',
          }),
        ]),
      },
      sdkMethod: 'sdk.projects.reports.createProjectReport',
      sdkUsage: expect.arrayContaining([
        expect.stringContaining(
          'const result = await sdk.projects.reports.createProjectReport(',
        ),
      ]),
      requestBody: {
        examples: expect.arrayContaining([
          expect.objectContaining({
            mediaType: 'application/json',
            source: 'explicit',
          }),
        ]),
        mediaTypes: ['application/json'],
        required: true,
      },
      responses: expect.arrayContaining([
        expect.objectContaining({
          examples: expect.arrayContaining([
            expect.objectContaining({
              name: 'accepted',
            }),
          ]),
          status: '202',
        }),
      ]),
    })
    expect(preview.overview?.content).toMatchObject({
      readiness: {
        authSchemeCount: 1,
        modelCount: 5,
        operationCount: 3,
        resourceGroupCount: 2,
        serverCount: 1,
      },
      startHere: expect.arrayContaining([
        expect.objectContaining({
          title: 'Configure SDK setup',
        }),
      ]),
    })
    expect(preview.sourceArtifactPaths).toContain('docs/reference/index.mdx')
  })

  it('adds SDK usage and schema-derived JSON examples to API reference pages when examples are omitted', async () => {
    const { artifacts, preview } =
      await generateRenderedDocsOutput(petstoreFixturePath)

    /**
     * Update pet doc for SDK generation.
     */
    const updatePetDoc = artifacts.find(
      (artifact) => artifact.path === 'docs/reference/(api)/pet/update-pet.mdx',
    )

    expect(updatePetDoc?.content).toContain('## SDK Usage')
    expect(updatePetDoc?.content.indexOf('## SDK Usage')).toBeLessThan(
      updatePetDoc?.content.indexOf('## Request Body') ??
        Number.MAX_SAFE_INTEGER,
    )
    expect(updatePetDoc?.content).toContain(
      'const result = await sdk.pet.updatePet({',
    )
    expect(updatePetDoc?.content).toContain('  id: 10,')
    expect(updatePetDoc?.content).toContain('"name": "doggie"')
    expect(updatePetDoc?.content).toContain('"photoUrls": [')

    /**
     * Update pet page for SDK generation.
     */
    const updatePetPage = preview.pages.find(
      (page) => page.operationId === 'updatePet',
    )
    expect(updatePetPage?.content).toMatchObject({
      sdkMethod: 'sdk.pet.updatePet',
      sdkUsage: expect.arrayContaining([
        expect.stringContaining('const result = await sdk.pet.updatePet({'),
      ]),
      requestBody: {
        examples: expect.arrayContaining([
          expect.objectContaining({
            mediaType: 'application/json',
            source: 'schema',
          }),
        ]),
      },
      responses: expect.arrayContaining([
        expect.objectContaining({
          examples: expect.arrayContaining([
            expect.objectContaining({
              mediaType: 'application/json',
              source: 'schema',
            }),
          ]),
          status: '200',
        }),
      ]),
    })
  })

  it('adds form conversion notes to operation docs and preview metadata', async () => {
    const { artifacts, preview } =
      await generateRenderedDocsOutput(formRequestOpenApi)

    /**
     * Upload avatar doc for SDK generation.
     */
    const uploadAvatarDoc = artifacts.find(
      (artifact) =>
        artifact.path.endsWith('/upload-avatar.mdx') ||
        artifact.path.endsWith('/upload-avatar.md'),
    )

    /**
     * Build session doc while retaining the SDK generation conventions.
     */
    const createSessionDoc = artifacts.find(
      (artifact) =>
        artifact.path.endsWith('/create-session.mdx') ||
        artifact.path.endsWith('/create-session.md'),
    )

    /**
     * Update profile doc for SDK generation.
     */
    const updateProfileDoc = artifacts.find(
      (artifact) =>
        artifact.path.endsWith('/update-profile.mdx') ||
        artifact.path.endsWith('/update-profile.md'),
    )

    expect(uploadAvatarDoc?.content).toContain(
      'Pass a plain object for this form request',
    )
    expect(uploadAvatarDoc?.content).toContain(
      'converts the object into `FormData`',
    )
    expect(uploadAvatarDoc?.content).toContain('sdk.files.uploadAvatar({')
    expect(createSessionDoc?.content).toContain(
      'converts the object into `URLSearchParams`',
    )
    expect(createSessionDoc?.content).toContain('sdk.sessions.createSession({')
    expect(updateProfileDoc?.content).toContain('sdk.files.updateProfile({')
    expect(updateProfileDoc?.content).not.toContain(
      'converts the object into `FormData`',
    )

    /**
     * Upload avatar page for SDK generation.
     */
    const uploadAvatarPage = preview.pages.find(
      (page) => page.operationId === 'uploadAvatar',
    )

    /**
     * Build session page while retaining the SDK generation conventions.
     */
    const createSessionPage = preview.pages.find(
      (page) => page.operationId === 'createSession',
    )

    /**
     * Update profile page for SDK generation.
     */
    const updateProfilePage = preview.pages.find(
      (page) => page.operationId === 'updateProfile',
    )
    expect(uploadAvatarPage?.content).toMatchObject({
      requestBody: {
        description: expect.stringContaining(
          'Pass a plain object for this form request',
        ),
      },
      sdkMethod: 'sdk.files.uploadAvatar',
    })
    expect(createSessionPage?.content).toMatchObject({
      requestBody: {
        description: expect.stringContaining('URLSearchParams'),
      },
      sdkMethod: 'sdk.sessions.createSession',
    })
    expect(updateProfilePage?.content).toMatchObject({
      requestBody: {
        mediaTypes: expect.arrayContaining([
          'application/json',
          'multipart/form-data',
        ]),
      },
      sdkMethod: 'sdk.files.updateProfile',
    })
    expect(
      (
        updateProfilePage?.content as {
          /**
           * Request body retained by the SDK generation contract.
           */
          requestBody?: {
            /**
             * Description retained by the SDK generation contract.
             */
            description?: string
          }
        }
      ).requestBody?.description ?? '',
    ).not.toContain('FormData')
  })

  it('escapes multiline request examples in SDK usage artifacts and preview data', async () => {
    const { artifacts, preview } =
      await generateRenderedDocsOutput(articlesFixturePath)

    /**
     * Operation doc for SDK generation.
     */
    const operationDoc = artifacts.find(
      (artifact) =>
        artifact.sourceOperationIds?.includes('createArticle') &&
        artifact.content.includes('## SDK Usage'),
    )

    /**
     * Resolve article doc from the supplied SDK generation inputs.
     */
    const getArticleDoc = artifacts.find(
      (artifact) =>
        artifact.sourceOperationIds?.includes('getArticle') &&
        artifact.content.includes('## Parameters'),
    )
    const escapedTextLine = "  text: '# Title\\n\\n## Head Line\\n\\nBody',"

    expect(operationDoc?.content).toContain(escapedTextLine)
    expect(operationDoc?.content).toContain('sdk.articles.createArticle')
    expect(operationDoc?.content).not.toContain('sdk.articles.articleApi')
    expect(operationDoc?.content).not.toContain("  text: '# Title\n")
    expect(operationDoc?.content).not.toContain('\n## Head Line\n')
    expect(getArticleDoc?.content).toContain(
      '| `id` | path | yes | Resource ID | 1 |',
    )

    /**
     * Build article page while retaining the SDK generation conventions.
     */
    const createArticlePage = preview.pages.find(
      (page) => page.operationId === 'createArticle',
    )

    /**
     * Resolve article page from the supplied SDK generation inputs.
     */
    const getArticlePage = preview.pages.find(
      (page) => page.operationId === 'getArticle',
    )
    expect(createArticlePage?.content).toMatchObject({
      sdkMethod: 'sdk.articles.createArticle',
      sdkUsage: expect.arrayContaining([escapedTextLine]),
    })
    expect(getArticlePage?.content).toMatchObject({
      parameters: [
        {
          description: 'Resource ID',
          in: 'path',
          name: 'id',
          required: true,
        },
      ],
      sdkMethod: 'sdk.articles.getArticle',
      sdkUsage: expect.arrayContaining([
        'const result = await sdk.articles.getArticle(1);',
      ]),
    })
  })

  it('uses readable SDK method names for opaque operation IDs in generated docs previews', async () => {
    const { artifacts, preview } = await generateRenderedDocsOutput(
      partnerCallbackOpenApi,
    )

    /**
     * Operation doc for SDK generation.
     */
    const operationDoc = artifacts.find(
      (artifact) =>
        artifact.path === 'docs/reference/(api)/partner/loginpartnercb.mdx',
    )
    expect(operationDoc?.sourceOperationIds).toEqual(['loginpartnercb'])
    expect(operationDoc?.content).toContain('operationId: loginpartnercb')
    expect(operationDoc?.content).toContain(
      'sdkMethod: sdk.api.partner.loginpartnercb',
    )
    expect(operationDoc?.content).toContain(
      'const result = await sdk.api.partner.loginpartnercb({',
    )
    expect(operationDoc?.content).not.toContain(
      'c123b55365ad7b30f1aed011d0021a38',
    )
    expect(operationDoc?.content).not.toContain(
      'c123B55365Ad7B30F1Aed011D0021A38',
    )

    /**
     * Partner page for SDK generation.
     */
    const partnerPage = preview.pages.find(
      (page) => page.operationId === 'loginpartnercb',
    )
    expect(partnerPage?.sourceArtifactPath).toBe(
      'docs/reference/(api)/partner/loginpartnercb.mdx',
    )
    expect(partnerPage?.content).toMatchObject({
      sdkMethod: 'sdk.api.partner.loginpartnercb',
      sdkUsage: expect.arrayContaining([
        expect.stringContaining(
          'const result = await sdk.api.partner.loginpartnercb(',
        ),
      ]),
    })
  })

  it('does not assign parsed input when an operation has no parameters', async () => {
    const { artifacts } = await generateRenderedDocsOutput(mixedAuthOpenApi)

    /**
     * Resource for SDK generation.
     */
    const resource = artifacts.find(
      (artifact) =>
        artifact.kind === 'sdk' &&
        artifact.path.startsWith('resources/') &&
        artifact.content.includes('async getPublicResource'),
    )

    /**
     * Parameterized resource for SDK generation.
     */
    const parameterizedResource = artifacts.find(
      (artifact) =>
        artifact.kind === 'sdk' &&
        artifact.path.startsWith('resources/') &&
        artifact.content.includes('async getHeaderResource'),
    )

    expect(resource?.content).toMatch(
      /\w+Schemas\.getPublicResource\.input\.parse\(input\);/,
    )
    expect(resource?.content).not.toMatch(
      /const data = \w+Schemas\.getPublicResource\.input\.parse\(input\);/,
    )
    expect(parameterizedResource?.content).toMatch(
      /const data = \w+Schemas\.getHeaderResource\.input\.parse\(input\);/,
    )
  })

  it('generates plain auth headers and docs for mixed security schemes', async () => {
    const { artifacts, preview } =
      await generateRenderedDocsOutput(mixedAuthOpenApi)

    /**
     * Client artifact for SDK generation.
     */
    const clientArtifact = artifacts.find(
      (artifact) => artifact.path === 'client.ts',
    )

    /**
     * Open api config for SDK generation.
     */
    const openApiConfig = artifacts.find(
      (artifact) => artifact.path === 'core/OpenAPI.ts',
    )

    /**
     * Request options for SDK generation.
     */
    const requestOptions = artifacts.find(
      (artifact) => artifact.path === 'core/ApiRequestOptions.ts',
    )

    /**
     * Request artifact for SDK generation.
     */
    const requestArtifact = artifacts.find(
      (artifact) => artifact.path === 'core/request.ts',
    )

    /**
     * Readme for SDK generation.
     */
    const readme = artifacts.find((artifact) => artifact.path === 'README.md')

    /**
     * Resource base for SDK generation.
     */
    const resourceBase = artifacts.find(
      (artifact) => artifact.path === 'resources/resource.ts',
    )

    /**
     * Header resource for SDK generation.
     */
    const headerResource = artifacts.find(
      (artifact) =>
        artifact.kind === 'sdk' &&
        artifact.path.startsWith('resources/') &&
        artifact.content.includes('async getHeaderResource'),
    )

    /**
     * Cookie resource for SDK generation.
     */
    const cookieResource = artifacts.find(
      (artifact) =>
        artifact.kind === 'sdk' &&
        artifact.path.startsWith('resources/') &&
        artifact.content.includes('async getCookieResource'),
    )

    /**
     * Overview doc for SDK generation.
     */
    const overviewDoc = artifacts.find(
      (artifact) => artifact.path === 'docs/reference/index.mdx',
    )

    /**
     * Sdk setup doc for SDK generation.
     */
    const sdkSetupDoc = artifacts.find(
      (artifact) => artifact.path === 'docs/reference/sdk-configuration.mdx',
    )

    expect(clientArtifact?.content).not.toContain('AuthConfig')
    expect(clientArtifact?.content).not.toContain('auth?: AuthConfig;')
    expect(clientArtifact?.content).toContain('export type Logger')
    expect(clientArtifact?.content).toContain('setConfig(config: Config = {})')
    expect(clientArtifact?.content).toContain('getConfig(): OpenAPIConfig')
    expect(clientArtifact?.content).toContain(
      'setHeaders(headers: ClientHeaders)',
    )
    expect(clientArtifact?.content).toContain('getHeaders(): OpenAPIConfig')
    expect(clientArtifact?.content).not.toContain('TokenConfig')
    expect(clientArtifact?.content).not.toContain('setToken(')
    expect(clientArtifact?.content).not.toContain('getToken(')
    expect(clientArtifact?.content).not.toContain('clearToken(')
    expect(clientArtifact?.content).toContain('enableLogs(): void')
    expect(clientArtifact?.content).toContain('disableLogs(): void')
    expect(clientArtifact?.content).toContain(
      "export { ApiError, ResponseParseError } from './core/ApiError';",
    )
    expect(clientArtifact?.content).toContain(
      "export type { ApiResult } from './core/ApiResult';",
    )
    expect(clientArtifact?.content).toContain(
      'before: this.config.interceptors.request',
    )
    expect(clientArtifact?.content).toContain(
      'after: this.config.interceptors.response',
    )
    expect(clientArtifact?.content).toContain(
      "debug: debug ? level('debug') : noopLogger.debug",
    )
    expect(clientArtifact?.content).not.toContain('this.config.AUTH = auth')
    expect(clientArtifact?.content).toContain('export type RequestArgs')
    expect(clientArtifact?.content).toContain(
      'export type FetchArgs<T = unknown> = RequestArgs<T>',
    )
    for (const method of [
      'delete',
      'get',
      'head',
      'options',
      'patch',
      'post',
      'put',
      'trace',
    ]) {
      expect(clientArtifact?.content).toContain(
        `${method}<T = unknown>(url: string, init: RequestArgs<T> = {})`,
      )
      expect(resourceBase?.content).toContain(`${method}<T = unknown>(`)
      expect(resourceBase?.content).toContain(
        `return this.client.${method}<T>(url, this.withResourceHeaders(init));`,
      )
    }
    expect(openApiConfig?.content).not.toContain('export type AuthConfig')
    expect(openApiConfig?.content).not.toContain(
      'AUTH?: AuthConfig | undefined;',
    )
    expect(openApiConfig?.content).not.toContain('AUTH: undefined')
    expect(openApiConfig?.content).not.toContain('TOKEN')
    expect(openApiConfig?.content).not.toContain('USERNAME')
    expect(openApiConfig?.content).not.toContain('PASSWORD')
    expect(requestArtifact?.content).not.toContain('options.errors')
    expect(requestArtifact?.content).not.toContain('...options.errors')
    expect(requestOptions?.content).not.toContain('readonly errors')
    expect(requestOptions?.content).not.toContain('readonly security')
    expect(requestOptions?.content).not.toContain('readonly mediaType')
    expect(requestOptions?.content).toContain(
      'readonly requestType?: RequestType;',
    )
    expect(
      artifacts.find(
        (artifact) => artifact.path === 'core/operationSecurity.ts',
      ),
    ).toBeUndefined()
    expect(resourceBase?.content).toContain('setConfig(config: Config)')
    expect(resourceBase?.content).toContain(
      'setHeaders(headers: ClientHeaders)',
    )
    expect(resourceBase?.content).toContain(
      'setAuthHeaders(headers: ClientHeaders)',
    )
    expect(resourceBase?.content).toContain('clearAuthHeaders(): void')
    expect(resourceBase?.content).toContain(
      'protected encodePathParam(value: unknown): string',
    )
    expect(resourceBase?.content).toContain(
      'this.client.config.ENCODE_PATH ?? encodeURIComponent',
    )
    expect(resourceBase?.content).not.toContain('TokenConfig')
    expect(resourceBase?.content).not.toContain('setToken(')
    expect(resourceBase?.content).not.toContain('getToken(')
    expect(resourceBase?.content).not.toContain('clearToken(')
    expect(resourceBase?.content).toContain('enableLogs(): ReturnType')
    expect(resourceBase?.content).toContain('get logger(): Logger')
    expect(resourceBase?.content).toContain(
      'get interceptors(): ClientInterceptors',
    )
    expect(resourceBase?.content).toContain('fetch<T = unknown>(')
    expect(resourceBase?.content).toContain(
      'return this.client.fetch<T>(input, this.withResourceHeaders(init));',
    )
    expect(readme?.content).toContain('# Mixed Auth API SDK')
    expect(readme?.content).toContain('## Authentication')
    expect(readme?.content).toContain('## Headers And Cookies')
    expect(readme?.content).toContain(
      "sdk.client.setHeaders({ 'X-Tenant-ID': 'tenant_456' });",
    )
    // The contract's first security requirement is an API key in the query.
    expect(readme?.content).toContain(
      'sdk.client.setConfig({ globalQuery: { access_token: apiKey } });',
    )
    expect(readme?.content).not.toContain('YOUR_BEARER_TOKEN')
    // The resource lines follow the same requirement, not a fixed header key.
    expect(readme?.content).toContain(
      "sdk.bearer.setQuery({ access_token: 'YOUR_API_KEY' });",
    )
    expect(readme?.content).not.toContain('X-API-Key')
    expect(readme?.content).toContain('Better Auth')
    expect(readme?.content).toContain('NextAuth')
    expect(readme?.content).toContain('sdk.client.interceptors.before.use')
    expect(readme?.content).toContain('sdk.client.logger.debug')
    expect(readme?.content).toContain('## Resource Client Controls')
    expect(readme?.content).toContain('sdk.bearer.enableLogs();')
    expect(readme?.content).toContain('## Response And Error Format')
    expect(readme?.content).toContain('ApiResult<T>')
    expect(readme?.content).toContain('ApiError')
    expect(readme?.content).toContain('const sdk = new SdkClient({')
    expect(readme?.content).toContain("baseUrl: 'https://api.example.com'")
    expect(readme?.content).toContain('authHeaders')
    expect(readme?.content).not.toContain('auth: {')
    expect(readme?.content).not.toContain('{ auth }')
    expect(readme?.content).toContain('globalHeaders')
    expect(readme?.content).toContain("sdk.client.get('/resource'")
    expect(readme?.content).toContain(
      "await sdk.bearer.getBearerResource({}, { headers: { 'X-Request-ID': 'req_456' } });",
    )
    expect(readme?.content).toContain(
      'const result = await sdk.bearer.getBearerResource();',
    )
    expect(readme?.content).toContain(
      'const response = await sdk.bearer.getBearerResource();',
    )
    expect(readme?.content).toContain('  await sdk.bearer.getBearerResource();')
    expect(readme?.content).not.toContain('sdk.api.pet')
    expect(readme?.content).toContain('## Response Validation')
    expect(readme?.content).toContain(
      "await sdk.bearer.getBearerResource({}, { validateResponses: 'off' });",
    )
    expect(readme?.content).not.toContain('setToken')
    expect(readme?.content).not.toContain('getToken')
    expect(readme?.content).not.toContain('clearToken')
    expect(readme?.content).not.toContain('`/pets/${petId}`')
    expect(readme?.content).not.toContain('getPetById(1)')
    expect(readme?.content).toContain("cookies: { session_id: 'SESSION_ID' }")
    expect(headerResource?.content).not.toContain('security: [{ schemes')
    expect(headerResource?.content).not.toContain('errors: {')
    expect(headerResource?.content).toContain('...options.headers')
    expect(headerResource?.content).not.toContain('const sdk = new SdkClient(')
    expect(headerResource?.content).toContain("'X-Tenant-ID': data.xTenantId")
    expect(headerResource?.content).toContain('input: GetHeaderResourceInput')
    expect(cookieResource?.content).toContain('cookies: {')
    expect(cookieResource?.content).toContain('tracking_id: data.trackingId')
    expect(overviewDoc?.content).toContain('## SDK Authentication Setup')
    expect(overviewDoc?.content).toContain('authHeaders')
    expect(overviewDoc?.content).toContain('## SDK Request Configuration')
    expect(overviewDoc?.content).toContain('globalHeaders')
    expect(overviewDoc?.content).toContain('const sdk = new SdkClient({')
    expect(overviewDoc?.content).toContain("baseUrl: 'https://api.example.com'")
    expect(overviewDoc?.content).toContain('authHeaders')
    expect(overviewDoc?.content).not.toContain('auth: {')
    expect(overviewDoc?.content).not.toContain('{ auth }')
    expect(overviewDoc?.content).toContain(
      "headers: { 'X-Request-ID': 'req_123' }",
    )
    expect(overviewDoc?.content).toContain('WITH_CREDENTIALS: true')
    expect(overviewDoc?.content).toContain(
      "cookies: { session_id: 'SESSION_ID' }",
    )
    expect(overviewDoc?.content).toContain("sdk.client.get('/resource'")
    expect(overviewDoc?.content).toContain(
      "sdk.client.setHeaders({ 'X-Tenant-ID': 'tenant_456' });",
    )
    expect(overviewDoc?.content).toContain('HttpOnly session cookies')
    expect(overviewDoc?.content).toContain('sdk.client.interceptors.before.use')
    expect(overviewDoc?.content).toContain(
      'await sdk.bearer.getBearerResource();',
    )
    expect(overviewDoc?.content).toContain(
      'const result = await sdk.bearer.getBearerResource();',
    )
    expect(overviewDoc?.content).toContain(
      'const response = await sdk.bearer.getBearerResource();',
    )
    expect(overviewDoc?.content).toContain(
      '  await sdk.bearer.getBearerResource();',
    )
    expect(overviewDoc?.content).not.toContain('setToken')
    expect(overviewDoc?.content).not.toContain('getToken')
    expect(overviewDoc?.content).not.toContain('clearToken')
    expect(overviewDoc?.content).not.toContain('`/pets/${petId}`')
    expect(overviewDoc?.content).not.toContain('getPetById(1)')
    expect(overviewDoc?.content).toContain('Response and error format')
    expect(overviewDoc?.content).toContain('ApiResult<T>')
    expect(overviewDoc?.content).toContain('ApiError')
    expect(sdkSetupDoc?.content).toContain('## SDK Request Configuration')
    expect(sdkSetupDoc?.content).toContain('globalHeaders')
    expect(sdkSetupDoc?.content).toContain("baseUrl: 'https://api.example.com'")
    expect(sdkSetupDoc?.content).toContain('authHeaders')
    expect(sdkSetupDoc?.content).not.toContain('auth: {')
    expect(sdkSetupDoc?.content).not.toContain('{ auth }')
    expect(sdkSetupDoc?.content).toContain('Better Auth')
    expect(sdkSetupDoc?.content).toContain('NextAuth')
    expect(sdkSetupDoc?.content).toContain('sdk.bearer.enableLogs();')
    expect(sdkSetupDoc?.content).not.toContain('setToken')
    expect(sdkSetupDoc?.content).not.toContain('getToken')
    expect(sdkSetupDoc?.content).not.toContain('clearToken')
    expect(sdkSetupDoc?.content).not.toContain('`/pets/${petId}`')
    expect(sdkSetupDoc?.content).toContain('services.response')
    expect(preview.navigation).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: 'sdk-configuration',
          title: 'SDK Overview',
        }),
      ]),
    )
    expect(preview.pages).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: 'sdk-configuration',
          sourceArtifactPath: 'docs/reference/sdk-configuration.mdx',
        }),
      ]),
    )
    expect(preview.overview?.content).toMatchObject({
      sdkConfiguration: {
        clientDefaults: expect.arrayContaining([
          expect.stringContaining('globalHeaders'),
          expect.stringContaining('WITH_CREDENTIALS: true'),
        ]),
        perRequest: expect.arrayContaining([
          expect.stringContaining("headers: { 'X-Request-ID': 'req_123' }"),
          expect.stringContaining("cookies: { session_id: 'SESSION_ID' }"),
        ]),
        runtime: expect.arrayContaining([
          expect.stringContaining(
            "sdk.client.setHeaders({ 'X-Tenant-ID': 'tenant_456' });",
          ),
          expect.stringContaining('sdk.client.enableLogs();'),
        ]),
        resourceControls: expect.arrayContaining([
          expect.stringContaining('sdk.bearer.enableLogs();'),
          expect.stringContaining('await sdk.bearer.getBearerResource();'),
        ]),
        responseFormat: expect.arrayContaining([
          expect.stringContaining(
            'const result = await sdk.bearer.getBearerResource();',
          ),
          expect.stringContaining('response.url'),
        ]),
        errorFormat: expect.arrayContaining([
          expect.stringContaining('ApiError'),
          expect.stringContaining('  await sdk.bearer.getBearerResource();'),
          expect.stringContaining('error.status'),
        ]),
        sessionCookies: expect.arrayContaining([
          expect.stringContaining('WITH_CREDENTIALS: true'),
        ]),
      },
    })

    /**
     * Global page for SDK generation.
     */
    const globalPage = preview.pages.find(
      (page) => page.operationId === 'getGlobalResource',
    )

    /**
     * Public page for SDK generation.
     */
    const publicPage = preview.pages.find(
      (page) => page.operationId === 'getPublicResource',
    )

    /**
     * Bearer page for SDK generation.
     */
    const bearerPage = preview.pages.find(
      (page) => page.operationId === 'getBearerResource',
    )

    /**
     * Header page for SDK generation.
     */
    const headerPage = preview.pages.find(
      (page) => page.operationId === 'getHeaderResource',
    )

    /**
     * Cookie page for SDK generation.
     */
    const cookiePage = preview.pages.find(
      (page) => page.operationId === 'getCookieResource',
    )

    expect(globalPage?.content).toMatchObject({
      security: ['queryKey: query access_token'],
    })
    expect(publicPage?.content).toMatchObject({
      security: [],
    })
    expect(bearerPage?.content).toMatchObject({
      security: ['bearerAuth: Authorization: Bearer <token>'],
      sdkUsage: expect.arrayContaining([
        expect.stringContaining('getBearerResource('),
      ]),
    })
    expect(JSON.stringify(bearerPage?.content)).not.toContain(
      'const sdk = new SdkClient(',
    )
    expect(headerPage?.content).toMatchObject({
      security: ['headerKey: header X-API-Key'],
    })
    expect(cookiePage?.content).toMatchObject({
      security: ['cookieKey: cookie session_id'],
    })
  })

  it('renames operations that collide with inherited resource HTTP helpers', async () => {
    const { artifacts, client, preview } =
      await generateRenderedDocsOutput(reservedVerbOpenApi)

    /**
     * Resource for SDK generation.
     */
    const resource = artifacts.find(
      (artifact) =>
        artifact.kind === 'sdk' &&
        artifact.path.startsWith('resources/') &&
        artifact.content.includes('async get1('),
    )
    const warnings =
      client.issues?.filter(
        (issue) => issue.code === 'public-name-collision-resolved',
      ) ?? []

    expect(resource?.content).toContain('async get1(')
    expect(resource?.content).toContain(
      "const response = await this.get(`/tools/${this.serializePathParam('toolId', data.toolId, 'simple', false)}`, {",
    )
    expect(resource?.content).toContain('async post1(')
    expect(resource?.content).toContain(
      "const response = await this.post(`/tools/${this.serializePathParam('toolId', data.toolId, 'simple', false)}`, {",
    )
    expect(warnings).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          message: 'Resolved duplicate operation export name "get" as "get1".',
        }),
        expect.objectContaining({
          message:
            'Resolved duplicate operation export name "post" as "post1".',
        }),
      ]),
    )
    expect(preview.pages).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          operationId: 'get1',
          content: expect.objectContaining({
            sdkMethod: 'sdk.tools.get1',
          }),
        }),
        expect.objectContaining({
          operationId: 'post1',
          content: expect.objectContaining({
            sdkMethod: 'sdk.tools.post1',
          }),
        }),
      ]),
    )
  })

  it('generates axios runtime config, client helpers, and docs for credentials options', async () => {
    const { artifacts, preview } = await generateRenderedDocsOutput(
      mixedAuthOpenApi,
      'axios',
    )

    /**
     * Client artifact for SDK generation.
     */
    const clientArtifact = artifacts.find(
      (artifact) => artifact.path === 'client.ts',
    )

    /**
     * Open api config for SDK generation.
     */
    const openApiConfig = artifacts.find(
      (artifact) => artifact.path === 'core/OpenAPI.ts',
    )

    /**
     * Request artifact for SDK generation.
     */
    const requestArtifact = artifacts.find(
      (artifact) => artifact.path === 'core/request.ts',
    )

    /**
     * Readme for SDK generation.
     */
    const readme = artifacts.find((artifact) => artifact.path === 'README.md')

    /**
     * Resource base for SDK generation.
     */
    const resourceBase = artifacts.find(
      (artifact) => artifact.path === 'resources/resource.ts',
    )

    /**
     * Sdk setup doc for SDK generation.
     */
    const sdkSetupDoc = artifacts.find(
      (artifact) => artifact.path === 'docs/reference/sdk-configuration.mdx',
    )

    expect(clientArtifact?.content).toContain(
      "import type { AxiosRequestConfig } from 'axios';",
    )
    expect(clientArtifact?.content).toContain(
      'export type AxiosOptions = AxiosRequestConfig;',
    )
    expect(clientArtifact?.content).toContain(
      'setAxiosOptions(options: AxiosOptions)',
    )
    expect(clientArtifact?.content).toContain(
      "getAxiosOptions(): OpenAPIConfig['AXIOS_OPTIONS']",
    )
    expect(resourceBase?.content).toContain(
      'setAxiosOptions(options: AxiosOptions)',
    )
    expect(resourceBase?.content).toContain(
      "getAxiosOptions(): ReturnType<Client['getAxiosOptions']>",
    )
    expect(openApiConfig?.content).toContain(
      'AXIOS_OPTIONS?: AxiosRequestConfig | undefined;',
    )
    expect(openApiConfig?.content).toContain('AXIOS_OPTIONS: undefined,')
    expect(requestArtifact?.content).toContain('...config.AXIOS_OPTIONS')
    expect(requestArtifact?.content).toContain(
      '...(config.AXIOS_OPTIONS?.headers ?? {})',
    )
    expect(requestArtifact?.content).toContain(
      'withCredentials: config.AXIOS_OPTIONS?.withCredentials ?? config.WITH_CREDENTIALS',
    )
    expect(readme?.content).toContain('sdk.client.setAxiosOptions({')
    expect(readme?.content).toContain('withCredentials: true')
    expect(sdkSetupDoc?.content).toContain('sdk.client.setAxiosOptions({')
    expect(sdkSetupDoc?.content).toContain('timeout: 10000')
    expect(preview.overview?.content).toMatchObject({
      sdkConfiguration: {
        notes: expect.arrayContaining([
          expect.stringContaining('setAxiosOptions'),
        ]),
        sessionCookies: expect.arrayContaining([
          expect.stringContaining('sdk.client.setAxiosOptions({'),
          expect.stringContaining('withCredentials: true'),
        ]),
      },
    })
  })
})
