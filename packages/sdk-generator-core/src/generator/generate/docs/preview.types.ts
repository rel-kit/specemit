import type { OpenApi } from '../../../openapi/index'

import type {
  Config,
  SdkRenderOptions,
} from '@specemit/sdk-generator-shared/types/config'
import type { SdkResourcePath } from '@specemit/sdk-generator-shared/generator/generate/sdkResourcePaths.types'
import type { UploadPreviewArtifact } from '../artifacts'

/**
 * Dictionary contract used by sdk documentation.
 * @typeParam T - Value or model type carried through the input and result.
 */
export type Dictionary<T> = Record<string, T>

/**
 * Raw example contract used by sdk documentation.
 */
export interface RawExample {
  /**
   * Name retained by the sdk documentation contract.
   */
  name?: string | undefined

  /**
   * Summary retained by the sdk documentation contract.
   */
  summary?: string | undefined

  /**
   * Value retained by the sdk documentation contract.
   */
  value: unknown
}

/**
 * Raw media type contract used by sdk documentation.
 */
export interface RawMediaType {
  /**
   * Example retained by the sdk documentation contract.
   */
  example?: unknown

  /**
   * Examples retained by the sdk documentation contract.
   */
  examples?: Dictionary<{
    /**
     * Summary retained by the sdk documentation contract.
     */
    summary?: string | undefined

    /**
     * Value retained by the sdk documentation contract.
     */
    value?: unknown
  }>

  /**
   * Executable validation contract for schema at the sdk documentation boundary.
   */
  schema?: unknown
}

/**
 * Raw parameter contract used by sdk documentation.
 */
export interface RawParameter {
  /**
   * $ref retained by the sdk documentation contract.
   */
  $ref?: string | undefined

  /**
   * Description retained by the sdk documentation contract.
   */
  description?: string | undefined

  /**
   * Example retained by the sdk documentation contract.
   */
  example?: unknown

  /**
   * Examples retained by the sdk documentation contract.
   */
  examples?: Dictionary<{
    /**
     * Summary retained by the sdk documentation contract.
     */
    summary?: string | undefined

    /**
     * Value retained by the sdk documentation contract.
     */
    value?: unknown
  }>

  /**
   * In retained by the sdk documentation contract.
   */
  in?: string | undefined

  /**
   * Name retained by the sdk documentation contract.
   */
  name?: string | undefined

  /**
   * Required retained by the sdk documentation contract.
   */
  required?: boolean | undefined

  /**
   * Executable validation contract for schema at the sdk documentation boundary.
   */
  schema?: unknown
}

/**
 * Raw request body contract used by sdk documentation.
 */
export interface RawRequestBody {
  /**
   * Content retained by the sdk documentation contract.
   */
  content?: Dictionary<RawMediaType> | undefined

  /**
   * Description retained by the sdk documentation contract.
   */
  description?: string | undefined

  /**
   * Required retained by the sdk documentation contract.
   */
  required?: boolean | undefined
}

/**
 * Raw response contract used by sdk documentation.
 */
export interface RawResponse {
  /**
   * $ref retained by the sdk documentation contract.
   */
  $ref?: string | undefined

  /**
   * Content retained by the sdk documentation contract.
   */
  content?: Dictionary<RawMediaType> | undefined

  /**
   * Description retained by the sdk documentation contract.
   */
  description?: string | undefined
}

/**
 * Raw operation contract used by sdk documentation.
 */
export interface RawOperation {
  /**
   * Description retained by the sdk documentation contract.
   */
  description?: string | undefined

  /**
   * Choose source operationId naming when enabled, retaining collision resolution.
   */
  operationId?: string | undefined

  /**
   * Parameters retained by the sdk documentation contract.
   */
  parameters?: RawParameter[] | undefined

  /**
   * Request body retained by the sdk documentation contract.
   */
  requestBody?: RawRequestBody | undefined

  /**
   * Responses retained by the sdk documentation contract.
   */
  responses?: Dictionary<RawResponse> | undefined

  /**
   * Security retained by the sdk documentation contract.
   */
  security?: Record<string, unknown>[] | undefined

  /**
   * Summary retained by the sdk documentation contract.
   */
  summary?: string | undefined

  /**
   * Tags retained by the sdk documentation contract.
   */
  tags?: string[] | undefined
}

/**
 * Raw path item contract used by sdk documentation.
 */
export interface RawPathItem extends Record<string, unknown> {
  /**
   * Parameters retained by the sdk documentation contract.
   */
  parameters?: RawParameter[] | undefined
}

/**
 * Raw operation entry contract used by sdk documentation.
 */
export interface RawOperationEntry {
  /**
   * Method retained by the sdk documentation contract.
   */
  method: string

  /**
   * Operation retained by the sdk documentation contract.
   */
  operation: RawOperation

  /**
   * Form body note retained by the sdk documentation contract.
   */
  formBodyNote?: string | undefined

  /**
   * Choose source operationId naming when enabled, retaining collision resolution.
   */
  operationId: string

  /**
   * Path retained by the sdk documentation contract.
   */
  path: string

  /**
   * Sdk method retained by the sdk documentation contract.
   */
  sdkMethod?: string | undefined

  /**
   * Property names that lead to the operation's resource, chosen over all
   * operations of the document by `withSdkResourcePaths`.
   */
  sdkResourcePath?: SdkResourcePath | undefined

  /**
   * Tag group of the operation when the preview is rendered with
   * `grouping: 'tag'`; absent in `path` mode and on an untagged operation.
   */
  sdkGroupName?: string | undefined

  /**
   * Sdk usage retained by the sdk documentation contract.
   */
  sdkUsage?: string[] | undefined

  /**
   * Tag retained by the sdk documentation contract.
   */
  tag: string

  /**
   * Title retained by the sdk documentation contract.
   */
  title: string
}

/**
 * Artifact operation metadata contract used by sdk documentation.
 */
export interface ArtifactOperationMetadata {
  /**
   * Choose source operationId naming when enabled, retaining collision resolution.
   */
  operationId: string

  /**
   * Path retained by the sdk documentation contract.
   */
  path: string

  /**
   * Method retained by the sdk documentation contract.
   */
  method: string

  /**
   * Form body note retained by the sdk documentation contract.
   */
  formBodyNote?: string | undefined

  /**
   * Sdk method retained by the sdk documentation contract.
   */
  sdkMethod?: string | undefined
}

/**
 * Overview artifact category contract used by sdk documentation.
 */
export interface OverviewArtifactCategory {
  /**
   * Count retained by the sdk documentation contract.
   */
  count: number

  /**
   * Description retained by the sdk documentation contract.
   */
  description: string

  /**
   * Kind retained by the sdk documentation contract.
   */
  kind: UploadPreviewArtifact['kind']

  /**
   * Label retained by the sdk documentation contract.
   */
  label: string
}

/**
 * Overview operation group contract used by sdk documentation.
 */
export interface OverviewOperationGroup {
  /**
   * First operation id retained by the sdk documentation contract.
   */
  firstOperationId?: string | undefined

  /**
   * First operation title retained by the sdk documentation contract.
   */
  firstOperationTitle?: string | undefined

  /**
   * Name retained by the sdk documentation contract.
   */
  name: string

  /**
   * Operation count retained by the sdk documentation contract.
   */
  operationCount: number

  /**
   * Path retained by the sdk documentation contract.
   */
  path: string

  /**
   * Sdk namespaces retained by the sdk documentation contract.
   */
  sdkNamespaces: string[]
}

/**
 * Overview next read contract used by sdk documentation.
 */
export interface OverviewNextRead {
  /**
   * Description retained by the sdk documentation contract.
   */
  description: string

  /**
   * Page id retained by the sdk documentation contract.
   */
  pageId: string

  /**
   * Path retained by the sdk documentation contract.
   */
  path: string

  /**
   * Title retained by the sdk documentation contract.
   */
  title: string
}

/**
 * Rendered docs nav item contract used by sdk documentation.
 */
export interface RenderedDocsNavItem {
  /**
   * Children retained by the sdk documentation contract.
   */
  children?: RenderedDocsNavItem[] | undefined

  /**
   * Id retained by the sdk documentation contract.
   */
  id: string

  /**
   * Choose source operationId naming when enabled, retaining collision resolution.
   */
  operationId?: string | undefined

  /**
   * Path retained by the sdk documentation contract.
   */
  path: string

  /**
   * Title retained by the sdk documentation contract.
   */
  title: string
}

/**
 * Rendered docs page contract used by sdk documentation.
 */
export interface RenderedDocsPage {
  /**
   * Content retained by the sdk documentation contract.
   */
  content: unknown

  /**
   * Id retained by the sdk documentation contract.
   */
  id: string

  /**
   * Kind retained by the sdk documentation contract.
   */
  kind: 'overview' | 'operation' | 'tag'

  /**
   * Choose source operationId naming when enabled, retaining collision resolution.
   */
  operationId?: string | undefined

  /**
   * Source artifact path retained by the sdk documentation contract.
   */
  sourceArtifactPath?: string | undefined

  /**
   * Title retained by the sdk documentation contract.
   */
  title: string
}

/**
 * Rendered documentation preview contract used by sdk documentation.
 */
export interface RenderedDocumentationPreview {
  /**
   * Navigation retained by the sdk documentation contract.
   */
  navigation: RenderedDocsNavItem[]

  /**
   * Overview retained by the sdk documentation contract.
   */
  overview?: RenderedDocsPage | undefined

  /**
   * Pages retained by the sdk documentation contract.
   */
  pages: RenderedDocsPage[]

  /**
   * Source artifact paths retained by the sdk documentation contract.
   */
  sourceArtifactPaths: string[]
}

/**
 * Create rendered docs preview options contract used by sdk documentation.
 */
export interface CreateRenderedDocsPreviewOptions {
  /**
   * Artifacts retained by the sdk documentation contract.
   */
  artifacts: readonly UploadPreviewArtifact[]

  /**
   * Client name retained by the sdk documentation contract.
   */
  clientName?: Config['client']['name'] | undefined

  /**
   * Configured name retained by the sdk documentation contract.
   */
  configuredName?: Config['name'] | undefined

  /**
   * How the SDK the preview documents arranges its operations; it decides
   * the call path of an operation the artifacts do not describe.
   * @default 'path'
   */
  grouping?: Config['grouping']

  /**
   * Open api retained by the sdk documentation contract.
   */
  openApi: OpenApi | Record<string, unknown>

  /**
   * Output path retained by the sdk documentation contract.
   */
  outputPath?: string | undefined

  /**
   * Source file name retained by the sdk documentation contract.
   */
  sourceFileName?: string | undefined
}

/**
 * Docs preview options contract used by sdk documentation.
 */
export type DocsPreviewOptions = Pick<SdkRenderOptions, 'name' | 'output'> & {
  /**
   * Client retained by the sdk documentation contract.
   */
  readonly client: Pick<Config['client'], 'name'>
}
