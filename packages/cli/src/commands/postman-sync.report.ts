/**
 * Human-readable lines for `postman sync`: where the collection went and one
 * line per added (`+`), changed (`~`) or removed (`-`) request.
 */
import type { PostmanSyncResult } from '../targets/postman.target.types'

/** Marker printed before each kind of change. */
const marker = { added: '+', changed: '~', removed: '-' } as const

/**
 * Describe a sync result.
 * @param collection - Collection path as given.
 * @param result - Sync result.
 * @param dryRun - Whether nothing was written.
 * @returns The lines for plain output.
 */
export const syncResultLines = (
  collection: string,
  result: PostmanSyncResult,
  dryRun: boolean,
): ReadonlyArray<string> => [
  `${dryRun ? 'Would update' : 'Updated'} ${collection}`,
  ...result.changes.map(
    (change) => `  ${marker[change.kind]} ${change.identity} (${change.name})`,
  ),
  `  = ${result.retained} unchanged`,
]
