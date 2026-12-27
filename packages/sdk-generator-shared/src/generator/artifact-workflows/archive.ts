import { artifactLimits, type ArtifactFile } from './types'

/**
 * Text encoder used by portable generator contracts.
 */
const textEncoder = new TextEncoder()

/**
 * Zip date used by portable generator contracts.
 */
const zipDate = ((2026 - 1980) << 9) | (1 << 5) | 1

/**
 * Zip time used by portable generator contracts.
 */
const zipTime = 0

/**
 * Crc table for portable generator contracts.
 */
const crcTable = Array.from({ length: 256 }, (_, index) => {
  let crc = index

  for (let bit = 0; bit < 8; bit += 1) {
    crc = crc & 1 ? 0xedb88320 ^ (crc >>> 1) : crc >>> 1
  }

  return crc >>> 0
})

/**
 * Crc32 for portable generator contracts.
 * @param bytes - Raw payload bytes inspected before decoding or verification.
 * @returns The `number` result.
 */
const crc32 = (bytes: Uint8Array): number => {
  let crc = 0xffffffff

  for (const byte of bytes) {
    crc = crcTable[(crc ^ byte) & 0xff]! ^ (crc >>> 8)
  }

  return (crc ^ 0xffffffff) >>> 0
}

/**
 * Write uint16 for portable generator contracts.
 * @param target - Selected transformation or output destination.
 * @param offset - Position within the source or output being inspected.
 * @param value - Value examined or transformed by the declared operation.
 * @returns Completion after the synchronous state change or validation.
 */
const writeUint16 = (target: Uint8Array, offset: number, value: number) => {
  target[offset] = value & 0xff
  target[offset + 1] = (value >>> 8) & 0xff
}

/**
 * Write uint32 for portable generator contracts.
 * @param target - Selected transformation or output destination.
 * @param offset - Position within the source or output being inspected.
 * @param value - Value examined or transformed by the declared operation.
 * @returns Completion after the synchronous state change or validation.
 */
const writeUint32 = (target: Uint8Array, offset: number, value: number) => {
  target[offset] = value & 0xff
  target[offset + 1] = (value >>> 8) & 0xff
  target[offset + 2] = (value >>> 16) & 0xff
  target[offset + 3] = (value >>> 24) & 0xff
}

/**
 * Concat bytes for portable generator contracts.
 * @param chunks - Ordered byte chunks collected from the input stream.
 * @returns The `Uint8Array` result.
 */
const concatBytes = (chunks: readonly Uint8Array[]): Uint8Array => {
  /**
   * Total length for portable generator contracts.
   */
  const totalLength = chunks.reduce((sum, chunk) => sum + chunk.length, 0)
  const output = new Uint8Array(totalLength)
  let offset = 0

  for (const chunk of chunks) {
    output.set(chunk, offset)
    offset += chunk.length
  }

  return output
}

/**
 * Validate archive entries for portable generator contracts.
 * @param files - Generated files in manifest order, with their logical paths and exact contents.
 * @returns Completion after the synchronous state change or validation.
 */
export const validateArchiveEntries = (
  files: readonly ArtifactFile[],
): void => {
  if (files.length > artifactLimits.files)
    throw new Error('Archive contains too many files.')
  let total = 0
  const paths = new Set<string>()
  for (const file of files) {
    if (
      !file.path ||
      file.path.includes('\\') ||
      /[\x00-\x1f\x7f:]/.test(file.path) ||
      file.path
        .split('/')
        .some((part) => !part || part === '.' || part === '..')
    )
      throw new Error('Unsafe archive path.')
    if (textEncoder.encode(file.path).byteLength > 65535)
      throw new Error('Archive path is too long.')
    if (paths.has(file.path)) throw new Error('Duplicate archive path.')
    paths.add(file.path)
    total += textEncoder.encode(file.content).byteLength
    if (total > artifactLimits.outputBytes)
      throw new Error('Archive exceeds 50 MiB.')
  }
}

/**
 * Build local file header while retaining the portable generator contracts conventions.
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns The `Uint8Array` result.
 */
const createLocalFileHeader = ({
  contentBytes,
  contentCrc,
  nameBytes,
}: {
  /**
   * Content bytes retained by the portable generator contract.
   */
  contentBytes: Uint8Array

  /**
   * Content crc retained by the portable generator contract.
   */
  contentCrc: number

  /**
   * Name bytes retained by the portable generator contract.
   */
  nameBytes: Uint8Array
}): Uint8Array => {
  const header = new Uint8Array(30 + nameBytes.length)

  writeUint32(header, 0, 0x04034b50)
  writeUint16(header, 4, 20)
  writeUint16(header, 6, 0x0800)
  writeUint16(header, 8, 0)
  writeUint16(header, 10, zipTime)
  writeUint16(header, 12, zipDate)
  writeUint32(header, 14, contentCrc)
  writeUint32(header, 18, contentBytes.length)
  writeUint32(header, 22, contentBytes.length)
  writeUint16(header, 26, nameBytes.length)
  writeUint16(header, 28, 0)
  header.set(nameBytes, 30)

  return header
}

/**
 * Build central directory header while retaining the portable generator contracts conventions.
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns The `Uint8Array` result.
 */
const createCentralDirectoryHeader = ({
  contentBytes,
  contentCrc,
  localHeaderOffset,
  nameBytes,
}: {
  /**
   * Content bytes retained by the portable generator contract.
   */
  contentBytes: Uint8Array

  /**
   * Content crc retained by the portable generator contract.
   */
  contentCrc: number

  /**
   * Local header offset retained by the portable generator contract.
   */
  localHeaderOffset: number

  /**
   * Name bytes retained by the portable generator contract.
   */
  nameBytes: Uint8Array
}): Uint8Array => {
  const header = new Uint8Array(46 + nameBytes.length)

  writeUint32(header, 0, 0x02014b50)
  writeUint16(header, 4, 20)
  writeUint16(header, 6, 20)
  writeUint16(header, 8, 0x0800)
  writeUint16(header, 10, 0)
  writeUint16(header, 12, zipTime)
  writeUint16(header, 14, zipDate)
  writeUint32(header, 16, contentCrc)
  writeUint32(header, 20, contentBytes.length)
  writeUint32(header, 24, contentBytes.length)
  writeUint16(header, 28, nameBytes.length)
  writeUint16(header, 30, 0)
  writeUint16(header, 32, 0)
  writeUint16(header, 34, 0)
  writeUint16(header, 36, 0)
  writeUint32(header, 38, 0)
  writeUint32(header, 42, localHeaderOffset)
  header.set(nameBytes, 46)

  return header
}

/**
 * Build end of central directory while retaining the portable generator contracts conventions.
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns The `Uint8Array` result.
 */
const createEndOfCentralDirectory = ({
  centralDirectoryLength,
  centralDirectoryOffset,
  fileCount,
}: {
  /**
   * Central directory length retained by the portable generator contract.
   */
  centralDirectoryLength: number

  /**
   * Central directory offset retained by the portable generator contract.
   */
  centralDirectoryOffset: number

  /**
   * File count retained by the portable generator contract.
   */
  fileCount: number
}): Uint8Array => {
  const header = new Uint8Array(22)

  writeUint32(header, 0, 0x06054b50)
  writeUint16(header, 4, 0)
  writeUint16(header, 6, 0)
  writeUint16(header, 8, fileCount)
  writeUint16(header, 10, fileCount)
  writeUint32(header, 12, centralDirectoryLength)
  writeUint32(header, 16, centralDirectoryOffset)
  writeUint16(header, 20, 0)

  return header
}

/**
 * Build stored zip archive while retaining the portable generator contracts conventions.
 * @param artifacts - Rendered artifacts whose paths, languages and content determine downstream metadata.
 * @returns The `Uint8Array` result.
 */
export const createStoredZipArchive = (
  artifacts: readonly ArtifactFile[],
): Uint8Array => {
  validateArchiveEntries(artifacts)
  const localChunks: Uint8Array[] = []
  const centralDirectoryChunks: Uint8Array[] = []
  let localOffset = 0

  for (const artifact of [...artifacts].sort((a, b) =>
    a.path < b.path ? -1 : a.path > b.path ? 1 : 0,
  )) {
    const nameBytes = textEncoder.encode(artifact.path)
    const contentBytes = textEncoder.encode(artifact.content)
    const contentCrc = crc32(contentBytes)
    const localHeader = createLocalFileHeader({
      contentBytes,
      contentCrc,
      nameBytes,
    })

    localChunks.push(localHeader, contentBytes)
    centralDirectoryChunks.push(
      createCentralDirectoryHeader({
        contentBytes,
        contentCrc,
        localHeaderOffset: localOffset,
        nameBytes,
      }),
    )
    localOffset += localHeader.length + contentBytes.length
  }

  const centralDirectory = concatBytes(centralDirectoryChunks)

  const archive = concatBytes([
    ...localChunks,
    centralDirectory,
    createEndOfCentralDirectory({
      centralDirectoryLength: centralDirectory.length,
      centralDirectoryOffset: localOffset,
      fileCount: artifacts.length,
    }),
  ])
  if (archive.byteLength > artifactLimits.outputBytes)
    throw new Error('Archive exceeds 50 MiB.')
  return archive
}
