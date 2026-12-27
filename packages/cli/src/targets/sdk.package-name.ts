/**
 * The package name the `sdk` target gives the SDK when none was supplied:
 * `<title-slug>-sdk`, derived from the API title with the generator's own
 * file-name sanitizer, with runs of hyphens collapsed to one so a title such
 * as "Petstore - OpenAPI 3.0" does not yield `petstore---openapi-3-0-sdk`.
 * `specemit generate` also offers it as the pre-filled answer when it asks
 * for a package name interactively.
 */
import * as Predicate from 'effect/Predicate'
import { safeArtifactName } from '@specemit/sdk-generator-shared/generator/artifact-workflows/manifest'
import type { CanonicalOpenApi } from '@specemit/sdk-generator-shared/generator/artifact-workflows/types'

/**
 * Derive the default package name from the API title.
 * @param canonical - Canonical specification.
 * @returns `<title-slug>-sdk`; `api-sdk` when the document has no title.
 */
export const defaultPackageName = (canonical: CanonicalOpenApi): string => {
  const info = canonical.document.info
  const title = Predicate.hasProperty(info, 'title')
    ? String(info.title)
    : 'api'
  return `${safeArtifactName(title).replace(/-{2,}/g, '-')}-sdk`
}
