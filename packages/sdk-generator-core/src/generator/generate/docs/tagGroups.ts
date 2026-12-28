/**
 * Decides which tag page an operation's documentation belongs to. Tag pages
 * and their `meta.json` are written to paths derived from the tag's slug, so
 * two tags that differ only in case or punctuation (Cloudflare uses both
 * `webhooks` and `Webhooks`, `brand_protection` and `Brand Protection`) would
 * write the same files and fail generation with a path collision.
 * `createDocsTagResolver` maps every such spelling to one tag name; the
 * documentation builders in `artifacts.ts` and `model.ts` group by its result.
 */
import { slugifyDocsSegment } from '@specemit/sdk-generator-shared/generator/generate/docs/markdown'

/**
 * Create the tag resolver of one documentation build.
 * @param declaredTags - Names from the contract's top-level `tags`, in document order; they win over spellings that only operations use.
 * @returns A function that maps a tag name to the name that owns its slug: the declared tag with that slug, otherwise the first name the function was called with. The function keeps state, so use one resolver per build and call it in operation order.
 */
export const createDocsTagResolver = (
  declaredTags: readonly string[],
): ((tagName: string) => string) => {
  const ownerBySlug = new Map<string, string>()

  /**
   * Resolve one tag name, registering it when its slug is new.
   * @param tagName - Tag an operation is filed under.
   * @returns The tag name that owns the slug.
   */
  const resolve = (tagName: string): string => {
    const slug = slugifyDocsSegment(tagName)
    const owner = ownerBySlug.get(slug) ?? tagName
    ownerBySlug.set(slug, owner)
    return owner
  }

  declaredTags.forEach(resolve)
  return resolve
}
