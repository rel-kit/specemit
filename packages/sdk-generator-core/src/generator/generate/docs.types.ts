import type { Client } from '@specemit/sdk-generator-shared/types/client'

import type { CreateRenderedDocsPreviewOptions } from './docs/preview'

/**
 * Model aware rendered docs preview options contract used by SDK generation.
 */
export type ModelAwareRenderedDocsPreviewOptions =
  CreateRenderedDocsPreviewOptions & {
    /**
     * Client retained by the SDK generation contract.
     */
    readonly client?: Client | undefined
  }
