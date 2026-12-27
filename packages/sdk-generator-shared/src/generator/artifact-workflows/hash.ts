import { createHash } from 'node:crypto'

/**
 * Compute the content identity used by artifact cache and provenance contracts.
 * @param value - Value examined or transformed by the declared operation.
 * @returns The `string` result.
 */
export const sha256 = (value: string | Uint8Array): string =>
  createHash('sha256').update(value).digest('hex')
