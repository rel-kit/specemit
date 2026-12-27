import type { Client } from '@specemit/sdk-generator-shared/types/client'
import type { SdkRenderOptions } from '@specemit/sdk-generator-shared/types/config'

/**
 * Type render options contract used by SDK generation.
 */
export type TypeRenderOptions = Pick<SdkRenderOptions, 'client' | 'types'> & {
  /**
   * Sdk client retained by the SDK generation contract.
   */
  sdkClient?: Client | undefined
}

/**
 * Set unique type name result contract used by SDK generation.
 */
export interface SetUniqueTypeNameResult {
  /**
   * Did this function add a new property to the `client.types` object?
   */
  created: boolean

  /**
   * Unique name for the exported type.
   */
  name: string
}

/**
 * Unset unique type name result contract used by SDK generation.
 */
export interface UnsetUniqueTypeNameResult {
  /**
   * Did this function delete a property from the `client.types` object?
   */
  deleted: boolean

  /**
   * Unique name removed from the `client.types` object.
   */
  name: string
}
