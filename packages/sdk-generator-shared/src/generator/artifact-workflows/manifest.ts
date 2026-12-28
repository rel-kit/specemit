/**
 * Builds the deterministic `manifest.json` carried by MCP and Scalar artifacts
 * and the cache key the docs app uses for generated artifacts. Both embed the
 * generator fingerprint: a hash of every first-party generator workspace's
 * `package.json`, `src` and `templates`, computed once when this module loads
 * by locating the sibling workspaces next to this file. A bundler that inlines
 * this module (the `specemit` CLI) defines `__SPECEMIT_GENERATOR_FINGERPRINT__`
 * with the value computed at build time, because the workspaces are absent
 * after bundling.
 */
import { fileURLToPath } from 'node:url'
import { readdirSync, readFileSync, existsSync } from 'node:fs'
import path from 'node:path'
import packageJson from '../../../package.json'
import { validateArtifactPaths } from './archive-limits'
import { stableJson } from './core'
import { sha256 } from './hash'
import type {
  ArtifactDiagnostic,
  ArtifactFile,
  ArtifactManifest,
  CanonicalOpenApi,
  JsonObject,
} from './types'

/**
 * Fixed artifact timestamp preserving deterministic manifest and archive bytes.
 */
export const buildEpoch = '2026-01-01T00:00:00.000Z'

/**
 * Pinned generator and emitted dependency versions included in provenance and cache identity.
 */
export const artifactDependencyVersions = {
  effect: '4.0.1',
  '@effect/platform-bun': '4.0.1',
  c12: '1.11.1',
  '@apidevtools/json-schema-ref-parser': '11.6.4',
  'jsonc-parser': '3.3.1',
  'openapi-sampler': '1.6.1',
  camelcase: '8.0.0',
  prettier: '3.3.2',
  handlebars: '4.7.9',
  '@scalar/api-reference': '1.67.0',
  'openapi-to-postmanv2': '6.3.3',
  '@scalar/postman-to-openapi': '0.7.18',
  '@scalar/openapi-upgrader': '0.2.15',
  '@scalar/openapi-validator': '0.1.0',
  '@modelcontextprotocol/server': '2.0.0',
  '@modelcontextprotocol/hono': '2.0.0',
  hono: '4.12.8',
  '@hono/node-server': '1.19.14',
  yaml: '2.9.0',
  ajv: '8.20.0',
  'ajv-draft-04': '1.0.0',
  'ajv-formats': '3.0.1',
  valibot: '1.4.2',
  '@valibot/to-json-schema': '1.7.1',
  zod: '4.4.3',
  typescript: '5.5.3',
} as const

/**
 * Describe authored directory contents recursively in sorted filename order.
 * @param directory - Owning source or template directory to hash synchronously at module initialization.
 * @returns Relative entry names and content digests, excluding legacy test directories and spec files.
 */
const sourceFingerprint = (directory: string): string =>
  readdirSync(directory, { withFileTypes: true })
    .sort((a, b) => (a.name < b.name ? -1 : 1))
    .filter(
      (entry) => entry.name !== '__tests__' && !entry.name.endsWith('.spec.ts'),
    )
    .map(
      (entry) =>
        entry.name +
        ':' +
        (entry.isDirectory()
          ? sourceFingerprint(path.join(directory, entry.name))
          : sha256(readFileSync(path.join(directory, entry.name)))),
    )
    .join('\n')

/**
 * Installed sibling-workspace root used to locate owning manifests, source trees and templates.
 */
const workspaceDirectory = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../../..',
)

/**
 * Every first-party owner whose code or templates can change product artifact output.
 */
const fingerprintOwners = [
  'sdk-generator',
  'sdk-generator-shared',
  'sdk-generator-config',
  'sdk-generator-core',
  'sdk-generator-specification',
  'sdk-generator-postman',
  'sdk-generator-mcp',
  'sdk-generator-scalar',
  'sdk-generator-templates',
] as const

/**
 * Hash every first-party generator workspace found next to this module.
 * @returns The aggregate SHA-256; an absent workspace or folder contributes a fixed `absent` marker.
 */
const workspaceGeneratorFingerprint = (): string =>
  sha256(
    fingerprintOwners
      .map((owner) => {
        const directory = path.join(workspaceDirectory, owner)
        if (!existsSync(directory)) return `${owner}:absent`
        return [owner, 'package.json', 'src', 'templates']
          .map((part) => {
            if (part === owner) return part
            const entry = path.join(directory, part)
            if (!existsSync(entry)) return `${part}:absent`
            return `${part}:${part === 'package.json' ? sha256(readFileSync(entry)) : sourceFingerprint(entry)}`
          })
          .join('\n')
      })
      .join('\n'),
  )

/**
 * Generator fingerprint fixed at bundle time. Bundlers replace this identifier
 * with the workspace fingerprint computed during the build; in workspace
 * source it is never defined, and `typeof` on it is safe.
 */
declare const __SPECEMIT_GENERATOR_FINGERPRINT__: string | undefined

/** Aggregate source identity includes every product owner and both template packs. */
export const artifactGeneratorFingerprint: string =
  typeof __SPECEMIT_GENERATOR_FINGERPRINT__ === 'string'
    ? __SPECEMIT_GENERATOR_FINGERPRINT__
    : workspaceGeneratorFingerprint()

/**
 * Hash source identity, normalized options, aggregate generator identity and dependency versions.
 * @param rawSourceHash - Digest of the exact original source bytes.
 * @param options - Canonically serialized generation options that affect this artifact.
 * @returns A SHA-256 cache key using the existing persisted key format.
 */
export const artifactCacheKey = (rawSourceHash: string, options: unknown) =>
  sha256(
    stableJson({
      rawSourceHash,
      options,
      generator: artifactGeneratorFingerprint,
      dependencies: artifactDependencyVersions,
    }),
  )

/**
 * Normalize an archive basename to lowercase ASCII letters, digits and hyphens.
 * @param value - Contract title or requested basename before normalization.
 * @returns At most 70 characters with surrounding hyphens removed, falling back to `api` when empty.
 */
export const safeArtifactName = (value: string): string =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 70) || 'api'

/**
 * Build deterministic artifact metadata from the canonical contract and actual generated file digests.
 * @param input - Canonical source, selected operations, normalized options and actual emitted file contents.
 * @returns A deterministic manifest whose artifact ID hashes its source, generator, selection and sorted file digests.
 * @throws Error when file paths are unsafe, overlong or duplicated. Output size is not limited here.
 */
export const createArtifactManifest = (input: {
  /**
   * Canonical retained by the portable generator contract.
   */
  canonical: CanonicalOpenApi

  /**
   * Artifact type retained by the portable generator contract.
   */
  artifactType: ArtifactManifest['artifactType']

  /**
   * Options retained by the portable generator contract.
   */
  options: JsonObject

  /**
   * Files retained by the portable generator contract.
   */
  files: readonly ArtifactFile[]

  /**
   * Ordered contract diagnostics with stable codes, severity and source attribution.
   */
  diagnostics?: readonly ArtifactDiagnostic[]

  /**
   * Included operation ids retained by the portable generator contract.
   */
  includedOperationIds?: readonly string[]
}): ArtifactManifest => {
  // The manifest only records digests; the zip size limit belongs to archive creation.
  validateArtifactPaths(input.files)
  const {
    sourceFormat,
    sourceVersion,
    rawSha256,
    canonicalSha256,
    provenance,
  } = input.canonical
  const includedOperationIds =
    input.includedOperationIds ??
    input.canonical.operations.map((operation) => operation.operationId)
  const manifest = {
    schemaVersion: 1 as const,
    artifactType: input.artifactType,
    createdAt: buildEpoch,
    source: {
      sourceFormat,
      sourceVersion,
      rawSha256,
      canonicalSha256,
      provenance,
    },
    generator: {
      name: 'spec-emit',
      version: packageJson.version,
      templateVersion: artifactGeneratorFingerprint,
      dependencies: artifactDependencyVersions,
    },
    options: input.options,
    operationCount: includedOperationIds.length,
    includedOperationIds,
    excludedOperationIds: input.canonical.operations
      .filter(
        (operation) => !includedOperationIds.includes(operation.operationId),
      )
      .map((operation) => operation.operationId),
    diagnostics: input.diagnostics ?? input.canonical.diagnostics,
    files: input.files
      .filter((file) => file.path !== 'manifest.json')
      .map((file) => ({
        path: file.path,
        size: Buffer.byteLength(file.content),
        sha256: sha256(file.content),
      }))
      .sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0)),
  }
  return { ...manifest, artifactId: sha256(stableJson(manifest)) }
}
