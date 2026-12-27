import type { ImportExportItemObject } from './utils'

/**
 * Plain named symbol or aliased/type-only import/export specifier.
 */
export type ImportExportItem = ImportExportItemObject | string
