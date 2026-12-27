import type * as Effect from 'effect/Effect'

import type { Config } from '@specemit/sdk-generator-shared/types/config'
import type { Templates } from '../generate/utils/handlebars'
import type { TemplateRegistrationError } from '@specemit/sdk-generator-shared/generator/effect-core/GeneratorErrors'

/**
 * Template pack options contract used by SDK generation.
 */
export interface TemplatePackOptions {
  /**
   * Handlebars service naming pattern; registration state is isolated to its cached pack.
   */
  readonly serviceNamePattern?: Config['services']['name'] | undefined
}

/**
 * Immutable template packs acquired and reused within their owning generation Layer.
 */
export interface TemplatePackServiceShape {
  /**
   * Retrieve or compile an isolated Handlebars pack for the service-name pattern.
   * @param options - Naming options captured by the pack's helpers and service templates.
   * @returns A lazy immutable pack or TemplateRegistrationError; successful entries may be shared within the Layer and failures expire immediately.
   */
  readonly register: (
    options: TemplatePackOptions,
  ) => Effect.Effect<Templates, TemplateRegistrationError>
}
