import type { GeneratedSdkArtifactInput } from '../artifacts'

import type {
  RenderedDocsNavItem,
  RenderedDocsPage,
  RenderedDocumentationPreview,
} from './preview'

/**
 * Documentation model materialization contract used by sdk documentation.
 */
export interface DocumentationModelMaterialization {
  /**
   * Artifacts retained by the sdk documentation contract.
   */
  readonly artifacts: GeneratedSdkArtifactInput[]

  /**
   * Navigation retained by the sdk documentation contract.
   */
  readonly navigation: RenderedDocsNavItem[]

  /**
   * Pages retained by the sdk documentation contract.
   */
  readonly pages: RenderedDocsPage[]

  /**
   * Preview retained by the sdk documentation contract.
   */
  readonly preview: RenderedDocumentationPreview

  /**
   * Source operation ids by path retained by the sdk documentation contract.
   */
  readonly sourceOperationIdsByPath: Map<string, string[]>
}
