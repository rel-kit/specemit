import type { InlineClientSource } from './client'

import type { GeneratedSdkArtifactInput } from './artifacts'

/**
 * Runtime artifact sources contract used by SDK generation.
 */
export interface RuntimeArtifactSources {
  /**
   * Custom request content retained by the SDK generation contract.
   */
  readonly customRequestContent?: string | undefined

  /**
   * Inline client sources retained by the SDK generation contract.
   */
  readonly inlineClientSources?: readonly InlineClientSource[] | undefined
}

/**
 * Sdk artifact families contract used by SDK generation.
 */
export interface SdkArtifactFamilies {
  /**
   * Artifacts retained by the SDK generation contract.
   */
  readonly artifacts: GeneratedSdkArtifactInput[]

  /**
   * Shared types content retained by the SDK generation contract.
   */
  readonly sharedTypesContent: string
}
