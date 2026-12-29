import type { OpenApi } from '../../../openapi/index'

import type { Client } from '@specemit/sdk-generator-shared/types/client'
import type {
  Config,
  SdkRenderOptions,
} from '@specemit/sdk-generator-shared/types/config'
import type { GeneratedSdkArtifactInput } from '../artifacts'

import type {
  DocsEndpointDetail,
  DocsParameterDetail,
  DocsRequestBodyDetail,
  DocsResponseDetail,
} from './content'

import type { DocsParameterGroups, DocsResponseGroups } from './content'
import type {
  DocsExample,
  DocsMediaExample,
} from '@specemit/sdk-generator-shared/generator/generate/docs/examples'
import type {
  RenderedDocsNavItem,
  RenderedDocsPage,
  RenderedDocumentationPreview,
} from './preview'
import type { DocNodeId } from '@specemit/sdk-generator-shared/generator/generate/docs/documentation.types'

/**
 * Documentation node id contract used by sdk documentation.
 */
export type DocumentationNodeId = DocNodeId

/**
 * Documentation page kind contract used by sdk documentation.
 */
export type DocumentationPageKind = RenderedDocsPage['kind']

/**
 * Documentation editable kind contract used by sdk documentation.
 */
export type DocumentationEditableKind = 'title' | 'summary' | 'description'

/**
 * Documentation node kind contract used by sdk documentation.
 */
export type DocumentationNodeKind =
  | DocumentationEditableKind
  | 'generated-structure'

/**
 * Generated endpoint structure contract used by sdk documentation.
 */
export interface GeneratedEndpointStructure {
  /**
   * Type retained by the sdk documentation contract.
   */
  readonly type: 'endpoint'

  /**
   * Endpoint retained by the sdk documentation contract.
   */
  readonly endpoint: DocsEndpointDetail
}

/**
 * Generated parameter table structure contract used by sdk documentation.
 */
export interface GeneratedParameterTableStructure {
  /**
   * Type retained by the sdk documentation contract.
   */
  readonly type: 'parameter-table'

  /**
   * Groups retained by the sdk documentation contract.
   */
  readonly groups: DocsParameterGroups

  /**
   * Parameters retained by the sdk documentation contract.
   */
  readonly parameters: readonly DocsParameterDetail[]
}

/**
 * Generated request body structure contract used by sdk documentation.
 */
export interface GeneratedRequestBodyStructure {
  /**
   * Type retained by the sdk documentation contract.
   */
  readonly type: 'request-body'

  /**
   * Request body retained by the sdk documentation contract.
   */
  readonly requestBody: DocsRequestBodyDetail
}

/**
 * Generated response table structure contract used by sdk documentation.
 */
export interface GeneratedResponseTableStructure {
  /**
   * Type retained by the sdk documentation contract.
   */
  readonly type: 'response-table'

  /**
   * Groups retained by the sdk documentation contract.
   */
  readonly groups: DocsResponseGroups

  /**
   * Responses retained by the sdk documentation contract.
   */
  readonly responses: readonly DocsResponseDetail[]
}

/**
 * Generated security structure contract used by sdk documentation.
 */
export interface GeneratedSecurityStructure {
  /**
   * Type retained by the sdk documentation contract.
   */
  readonly type: 'security'

  /**
   * Requirements retained by the sdk documentation contract.
   */
  readonly requirements: readonly string[]
}

/**
 * Generated sdk snippet structure contract used by sdk documentation.
 */
export interface GeneratedSdkSnippetStructure {
  /**
   * Type retained by the sdk documentation contract.
   */
  readonly type: 'sdk-snippet'

  /**
   * Lines retained by the sdk documentation contract.
   */
  readonly lines: readonly string[]
}

/**
 * Generated schema structure contract used by sdk documentation.
 */
export interface GeneratedSchemaStructure {
  /**
   * Type retained by the sdk documentation contract.
   */
  readonly type: 'schema'

  /**
   * Name retained by the sdk documentation contract.
   */
  readonly name: string

  /**
   * Executable validation contract for schema at the sdk documentation boundary.
   */
  readonly schema: unknown
}

/**
 * Generated examples structure contract used by sdk documentation.
 */
export interface GeneratedExamplesStructure {
  /**
   * Type retained by the sdk documentation contract.
   */
  readonly type: 'examples'

  /**
   * Examples retained by the sdk documentation contract.
   */
  readonly examples: readonly (DocsExample | DocsMediaExample)[]
}

/**
 * Generated documentation table contract used by sdk documentation.
 */
export interface GeneratedDocumentationTable {
  /**
   * Columns retained by the sdk documentation contract.
   */
  readonly columns: readonly string[]

  /**
   * Rows retained by the sdk documentation contract.
   */
  readonly rows: readonly (readonly string[])[]
}

/**
 * Generated table structure contract used by sdk documentation.
 */
export interface GeneratedTableStructure {
  /**
   * Type retained by the sdk documentation contract.
   */
  readonly type: 'table'

  /**
   * Table retained by the sdk documentation contract.
   */
  readonly table: GeneratedDocumentationTable
}

/**
 * Generated documentation structure contract used by sdk documentation.
 */
export type GeneratedDocumentationStructure =
  | GeneratedEndpointStructure
  | GeneratedParameterTableStructure
  | GeneratedRequestBodyStructure
  | GeneratedResponseTableStructure
  | GeneratedSecurityStructure
  | GeneratedSdkSnippetStructure
  | GeneratedSchemaStructure
  | GeneratedExamplesStructure
  | GeneratedTableStructure

/**
 * Generated structure contract used by sdk documentation.
 */
export type GeneratedStructure = GeneratedDocumentationStructure

/**
 * Documentation node base contract used by sdk documentation.
 */
export interface DocumentationNodeBase {
  /**
   * Id retained by the sdk documentation contract.
   */
  readonly id: DocNodeId

  /**
   * Markdown retained by the sdk documentation contract.
   */
  readonly markdown: string

  /**
   * Source operation ids retained by the sdk documentation contract.
   */
  readonly sourceOperationIds: readonly string[]
}

/**
 * Editable documentation node contract used by sdk documentation.
 */
export interface EditableDocumentationNode extends DocumentationNodeBase {
  /**
   * Editable retained by the sdk documentation contract.
   */
  readonly editable: true

  /**
   * Kind retained by the sdk documentation contract.
   */
  readonly kind: DocumentationEditableKind
}

/**
 * Generated structure documentation node contract used by sdk documentation.
 */
export interface GeneratedStructureDocumentationNode
  extends DocumentationNodeBase {
  /**
   * Editable retained by the sdk documentation contract.
   */
  readonly editable: false

  /**
   * Kind retained by the sdk documentation contract.
   */
  readonly kind: 'generated-structure'

  /**
   * Structure retained by the sdk documentation contract.
   */
  readonly structure: GeneratedDocumentationStructure
}

/**
 * Documentation node contract used by sdk documentation.
 */
export type DocumentationNode =
  | EditableDocumentationNode
  | GeneratedStructureDocumentationNode

/**
 * Documentation page contract used by sdk documentation.
 */
export interface DocumentationPage {
  /**
   * Id retained by the sdk documentation contract.
   */
  readonly id: string

  /**
   * Kind retained by the sdk documentation contract.
   */
  readonly kind: DocumentationPageKind

  /**
   * Nodes retained by the sdk documentation contract.
   */
  readonly nodes: DocumentationNode[]

  /**
   * Choose source operationId naming when enabled, retaining collision resolution.
   */
  readonly operationId?: string | undefined

  /**
   * Source artifact path retained by the sdk documentation contract.
   */
  readonly sourceArtifactPath?: string | undefined

  /**
   * Title retained by the sdk documentation contract.
   */
  readonly title: string
}

/**
 * Documentation model contract used by sdk documentation.
 */
export interface DocumentationModel {
  /**
   * Generated output retained by the sdk documentation contract.
   */
  readonly generatedOutput?: DocumentationModelGeneratedOutput

  /**
   * Navigation retained by the sdk documentation contract.
   */
  readonly navigation: RenderedDocsNavItem[]

  /**
   * Pages retained by the sdk documentation contract.
   */
  readonly pages: DocumentationPage[]
}

/**
 * Documentation model generated output contract used by sdk documentation.
 */
export interface DocumentationModelGeneratedOutput {
  /**
   * Artifacts retained by the sdk documentation contract.
   */
  readonly artifacts: readonly GeneratedSdkArtifactInput[]

  /**
   * Preview retained by the sdk documentation contract.
   */
  readonly preview: RenderedDocumentationPreview

  /**
   * Source operation ids by path retained by the sdk documentation contract.
   */
  readonly sourceOperationIdsByPath: ReadonlyMap<string, readonly string[]>
}

/**
 * Dictionary contract used by sdk documentation.
 * @typeParam T - Value or model type carried through the input and result.
 */
export type Dictionary<T> = Record<string, T>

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
   * Path retained by the sdk documentation contract.
   */
  path: string
}

/**
 * Create documentation model options contract used by sdk documentation.
 */
export interface CreateDocumentationModelOptions {
  /**
   * On progress retained by the sdk documentation contract.
   */
  readonly onProgress?: ((completed: number, total: number) => void) | undefined

  /**
   * Client retained by the sdk documentation contract.
   */
  readonly client: Client

  /**
   * Config retained by the sdk documentation contract.
   */
  readonly config?: Pick<SdkRenderOptions, 'client' | 'name' | 'output'> &
    Pick<Config, 'grouping'>

  /**
   * Open api retained by the sdk documentation contract.
   */
  readonly openApi: OpenApi | Record<string, unknown>

  /**
   * Source file name retained by the sdk documentation contract.
   */
  readonly sourceFileName?: string | undefined
}
