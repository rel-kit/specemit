/**
 * Path and size rules for generated file sets. `validateArtifactPaths` is the
 * check every consumer needs before it trusts file paths (the manifest, the
 * verifier's temporary project, a zip): safe relative segments and no
 * duplicates. `assertArchiveSize` is the extra rule for zip archives only:
 * `archive.ts` calls it before and after building a stored zip that is
 * returned in memory by the programmatic workflows, where
 * `artifactLimits.outputBytes` (50 MiB) bounds the response. Folder output
 * written by the CLI never builds that archive and is not size-limited here.
 * Both functions are synchronous and throw; Effect callers translate the
 * throw at their own boundary.
 */
import * as Data from 'effect/Data'
import { artifactLimits } from './types'
import type { ArtifactFile } from './types'

/** Encoder for UTF-8 byte lengths. */
const textEncoder = new TextEncoder()

/** Bytes in one mebibyte. */
const mebibyte = 1024 * 1024

/**
 * Format a byte count in MiB with one decimal.
 * @param bytes - Size in bytes.
 * @returns Text such as `74.2 MiB`.
 */
const formatMebibytes = (bytes: number): string =>
  `${(bytes / mebibyte).toFixed(1)} MiB`

/** A zip archive would be larger than the in-memory archive limit. */
export class ArchiveLimitExceeded extends Data.TaggedError(
  'ArchiveLimitExceeded',
)<{
  /** Size of the archive or of its file contents so far, in bytes. */
  readonly totalBytes: number
  /** The enforced limit in bytes (`artifactLimits.outputBytes`). */
  readonly limitBytes: number
  /** Number of files in the set. */
  readonly fileCount: number
  /** Relative path of the largest file; safe to print. */
  readonly largestPath: string
  /** UTF-8 size of the largest file, in bytes. */
  readonly largestBytes: number
}> {
  override get message(): string {
    return `Archive exceeds ${formatMebibytes(this.limitBytes)}: ${this.fileCount} files total at least ${formatMebibytes(this.totalBytes)}, and the largest is ${this.largestPath} (${formatMebibytes(this.largestBytes)}). The limit applies to zip archives returned in memory, not to folder output: write the files to a folder with the specemit CLI, or select fewer operations.`
  }
}

/**
 * Describe an oversized archive, naming its largest file.
 * @param files - The file set that was being archived.
 * @param totalBytes - Bytes counted when the limit was crossed.
 * @returns The error to throw.
 */
export const archiveLimitExceeded = (
  files: readonly ArtifactFile[],
  totalBytes: number,
): ArchiveLimitExceeded => {
  let largestPath = ''
  let largestBytes = 0
  for (const file of files) {
    const bytes = textEncoder.encode(file.content).byteLength
    if (bytes < largestBytes) continue
    largestPath = file.path
    largestBytes = bytes
  }
  return new ArchiveLimitExceeded({
    totalBytes,
    limitBytes: artifactLimits.outputBytes,
    fileCount: files.length,
    largestPath,
    largestBytes,
  })
}

/**
 * Test one relative path for segments that could escape or confuse an output root.
 * @param path - Generated file path with `/` separators.
 * @returns True when the path is empty, has `\`, `:`, control characters, or an empty, `.` or `..` segment.
 */
const isUnsafePath = (path: string): boolean =>
  !path ||
  path.includes('\\') ||
  /[\x00-\x1f\x7f:]/.test(path) ||
  path.split('/').some((part) => !part || part === '.' || part === '..')

/**
 * Check that every generated path is safe, short enough and unique.
 * @param files - Generated files with their logical paths.
 * @returns Nothing; the file set is accepted.
 * @throws Error - A path is unsafe, longer than 65535 UTF-8 bytes, or repeated.
 */
export const validateArtifactPaths = (files: readonly ArtifactFile[]): void => {
  const paths = new Set<string>()
  for (const file of files) {
    if (isUnsafePath(file.path)) throw new Error('Unsafe archive path.')
    if (textEncoder.encode(file.path).byteLength > 65535)
      throw new Error('Archive path is too long.')
    if (paths.has(file.path)) throw new Error('Duplicate archive path.')
    paths.add(file.path)
  }
}

/**
 * Check that file contents fit the in-memory archive limit.
 * @param files - Files about to be zipped.
 * @returns Nothing; the contents fit.
 * @throws ArchiveLimitExceeded - The UTF-8 contents exceed `artifactLimits.outputBytes`.
 */
export const assertArchiveSize = (files: readonly ArtifactFile[]): void => {
  let total = 0
  for (const file of files) {
    total += textEncoder.encode(file.content).byteLength
    if (total > artifactLimits.outputBytes)
      throw archiveLimitExceeded(files, total)
  }
}
