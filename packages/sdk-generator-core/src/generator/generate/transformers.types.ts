import type { ModelMeta } from '@specemit/sdk-generator-shared/openapi/common/interfaces/client'

import type { TypesProps } from './types'

/**
 * Model props contract used by SDK generation.
 */
export interface ModelProps extends TypesProps {
  /**
   * Local type names retained by the SDK generation contract.
   */
  localTypeNames?: Set<string> | undefined

  /**
   * Path retained by the SDK generation contract.
   */
  path: Array<string>

  /**
   * Meta retained by the SDK generation contract.
   */
  meta?: ModelMeta | undefined
}
