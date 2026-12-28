/** The documentation folder as the preview reads it, before its sidebar is built. */
import type { DocsPage } from '@specemit/preview-viewer'
import type { DocsMeta } from './preview.docs.schemas'

/** A decoded `meta.json`. */
export type DocsMetaFile = typeof DocsMeta.Type

/** Pages and `meta.json` files, keyed by path below `docs/reference/` without extension. */
export type DocsFolder = {
  /** Pages, such as `(api)/pet/add-pet`. */
  readonly pages: ReadonlyMap<string, DocsPage>
  /** Folder settings, such as `(api)/pet`; the content root is the empty path. */
  readonly metas: ReadonlyMap<string, DocsMetaFile>
}
