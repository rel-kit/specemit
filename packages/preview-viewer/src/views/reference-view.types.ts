/** Types for `reference-view.tsx`. */
import type { DocsPage } from '../preview-data.types'

/** A page that documents an operation. */
export type OperationPage = DocsPage & Required<Pick<DocsPage, 'operation'>>
