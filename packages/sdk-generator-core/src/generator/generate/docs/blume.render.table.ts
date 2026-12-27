/**
 * The GFM table renderer shared by the Blume materializer's modules; every
 * cell is MDX-escaped and kept on one line.
 */
import { escapeCell } from './blume.mdx'
import type { GeneratedDocumentationTable } from './model'

/**
 * Render a GFM table with escaped cells.
 * @param table - Columns and rows.
 * @returns The table lines.
 */
export const renderTable = (table: GeneratedDocumentationTable): string[] => [
  `| ${table.columns.map(escapeCell).join(' | ')} |`,
  `| ${table.columns.map(() => '---').join(' | ')} |`,
  ...table.rows.map((row) => `| ${row.map(escapeCell).join(' | ')} |`),
  '',
]
