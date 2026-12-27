import type * as Effect from 'effect/Effect'

import type { GeneratedArtifactManifest } from '../generate/artifacts'

import type { Client } from '@specemit/sdk-generator-shared/types/client'
import type { Config } from '@specemit/sdk-generator-shared/types/config'
import type { Templates } from '../generate/utils/handlebars'
import type { ArtifactGenerationError } from '@specemit/sdk-generator-shared/generator/effect-core/GeneratorErrors'

import type { ResolvedOpenApiInput } from './OpenApiInputService'

/**
 * Rendering capability that plans output without mutating the destination directory.
 */
export interface ArtifactServiceShape {
  /**
   * Read configured runtime sources and render the ordered artifact/file-tree manifest.
   * @param openApi - OpenAPI document used to resolve models, references and operation semantics.
   * @param client - Parsed generator client whose model and operation identities are preserved.
   * @param templates - Compiled Handlebars pack isolated to its owning invocation.
   * @param config - Resolved generator options, including callbacks and naming behavior.
   * @returns A lazy manifest or ArtifactGenerationError for runtime-source loading or rendering; writing belongs to the separate writer capability.
   */
  readonly generate: (
    openApi: ResolvedOpenApiInput,
    client: Client,
    templates: Templates,
    config: Config,
  ) => Effect.Effect<GeneratedArtifactManifest, ArtifactGenerationError>
}
