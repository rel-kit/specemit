import type { SdkRenderOptions } from '@specemit/sdk-generator-shared/types/config'

/** Inputs for a generated initialization example; no runtime capability is acquired. */
export interface SdkSetupOptions {
  /** Transport selects Angular's required application-owned HTTP capability. */
  readonly clientName: SdkRenderOptions['client']['name']

  /** Consumer-selected name for the SDK's default import. */
  readonly className: string

  /** Existing serializable defaults whose property order and literal bytes are retained. */
  readonly configuration: Readonly<Record<string, unknown>>
}
