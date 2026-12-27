import type { ClientName, PositiveParityEntry } from './parityRunner.types'
export type { PositiveParityEntry } from './parityRunner.types'
import { positiveParityEntries } from './parityEntries'
export { positiveParityEntries } from './parityEntries'
import { createHash } from 'node:crypto'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import { load as loadYaml } from 'js-yaml'

import {
  createClient,
  createDocumentationSourceOperationIndex,
  createRenderedDocsPreview,
  createUploadPreviewArtifacts,
} from '../../src'
import type { Client, GeneratedSdkArtifact } from '../../src/types/client'
import type { GenerationIssue } from '../../src/types/issues'

/**
 * Baseline revision used by regression verification.
 */
const baselineRevision = '0a912b6640bbcc1e772ec2b02ee88e6d84736d44'

/**
 * Package root used by regression verification.
 */
const packageRoot = path.resolve(import.meta.dir, '../..')

/**
 * Fixture root used by regression verification.
 */
const fixtureRoot = path.join(packageRoot, 'fixtures')

/**
 * Active temp dirs used by regression verification.
 */
const activeTempDirs = new Set<string>()

/**
 * Cleanup temp dirs for regression verification.
 * @returns Completion after the synchronous state change or validation.
 */
const cleanupTempDirs = (): void => {
  for (const dir of activeTempDirs) {
    void rm(dir, { force: true, recursive: true })
    activeTempDirs.delete(dir)
  }
}

/**
 * Cleanup registered used by regression verification.
 */
let cleanupRegistered = false

/**
 * Register cleanup for regression verification.
 * @returns Completion after the synchronous state change or validation.
 */
const registerCleanup = (): void => {
  if (cleanupRegistered) {
    return
  }

  cleanupRegistered = true
  process.once('beforeExit', cleanupTempDirs)
  for (const signal of ['SIGINT', 'SIGTERM'] as const) {
    process.once(signal, () => {
      cleanupTempDirs()
      process.kill(process.pid, signal)
    })
  }
}

/**
 * With parity temp dir for regression verification.
 * @typeParam T - Value or model type carried through the input and result.
 * @param id - Stable identifier used to resolve the selected entity.
 * @param run - Invocation state or workflow used by this verification.
 * @returns A Promise resolving to `T`; rejections retain the boundary's error translation.
 */
export const withParityTempDir = async <T>(
  id: string,
  run: (dir: string) => Promise<T>,
): Promise<T> => {
  registerCleanup()
  const dir = await mkdtemp(
    path.join(os.tmpdir(), `specemit-sdk-parity-${id}-`),
  )
  activeTempDirs.add(dir)

  try {
    return await run(dir)
  } finally {
    activeTempDirs.delete(dir)
    await rm(dir, { force: true, recursive: true })
  }
}

/**
 * Sha256 for regression verification.
 * @param content - Exact text or bytes consumed by this boundary.
 * @returns The `string` result.
 */
const sha256 = (content: string | Buffer): string =>
  createHash('sha256').update(content).digest('hex')

/**
 * Compact issue for regression verification.
 * @param issue - Generation diagnostic to retain or classify.
 * @returns The computed result under the existing regression verification contract.
 */
const compactIssue = (issue: GenerationIssue) => ({
  blocking: issue.blocking,
  code: issue.code,
  severity: issue.severity,
  sourceKind: issue.sourceLocation?.kind ?? 'unknown',
})

/**
 * File digest for regression verification.
 * @param relativePath - Path relative to the owning artifact or source root.
 * @param content - Exact text or bytes consumed by this boundary.
 * @returns The `{ bytes: number; path: string; sha256: string; }` result.
 */
const fileDigest = (relativePath: string, content: string | Buffer) => ({
  bytes: Buffer.byteLength(content),
  path: relativePath,
  sha256: sha256(content),
})

/**
 * Read fixture document for regression verification.
 * @param fixturePath - Named contract fixture used for this verification.
 * @returns A Promise resolving to `Record<string, unknown>`; rejections retain the boundary's error translation.
 */
const readFixtureDocument = async (
  fixturePath: string,
): Promise<Record<string, unknown>> => {
  const source = await readFile(fixturePath, 'utf8')
  return fixturePath.endsWith('.yaml') || fixturePath.endsWith('.yml')
    ? (loadYaml(source) as Record<string, unknown>)
    : (JSON.parse(source) as Record<string, unknown>)
}

/**
 * Generated files for regression verification.
 * @param outputPath - Destination path for emitted or verified artifacts.
 * @returns A Promise resolving to `{ bytes: number; path: string; sha256: string; }[]`; rejections retain the boundary's error translation.
 */
const generatedFiles = async (outputPath: string) => {
  const files: ReturnType<typeof fileDigest>[] = []
  const glob = new Bun.Glob('**/*')

  for await (const relativePath of glob.scan({
    cwd: outputPath,
    onlyFiles: true,
  })) {
    const content = await readFile(path.join(outputPath, relativePath))
    files.push(fileDigest(relativePath.replace(/\\/g, '/'), content))
  }

  return files.sort((left, right) => left.path.localeCompare(right.path))
}

/**
 * Compact artifact for regression verification.
 * @param artifact - Generated artifact with its path, content and metadata.
 * @returns The computed result under the existing regression verification contract.
 */
const compactArtifact = (artifact: GeneratedSdkArtifact) => ({
  bytes: Buffer.byteLength(artifact.content),
  kind: artifact.kind,
  language: artifact.language,
  name: artifact.name,
  path: artifact.path,
  publishable: artifact.publishable,
  sha256: sha256(artifact.content),
  sourceKinds: [
    ...new Set(
      artifact.sourceLocations?.map((location) => location.kind) ?? [],
    ),
  ].sort(),
})

/**
 * Compact docs preview for regression verification.
 * @param fixturePath - Named contract fixture used for this verification.
 * @param client - Parsed generator client whose model and operation identities are preserved.
 * @param artifacts - Rendered artifacts whose paths, languages and content determine downstream metadata.
 * @param clientName - One of the supported fetch, axios, node, xhr or angular targets.
 * @returns A Promise resolving to the declared result after owned asynchronous work completes.
 */
const compactDocsPreview = async (
  fixturePath: string,
  client: Client,
  artifacts: readonly GeneratedSdkArtifact[],
  clientName: ClientName,
) => {
  const openApi = await readFixtureDocument(fixturePath)
  const uploadArtifacts = createUploadPreviewArtifacts({
    artifacts,
    sourceOperationIdsByPath: createDocumentationSourceOperationIndex(
      openApi as Parameters<typeof createDocumentationSourceOperationIndex>[0],
      client,
    ),
  })
  const preview = createRenderedDocsPreview({
    artifacts: uploadArtifacts,
    clientName,
    openApi,
    sourceFileName: path.basename(fixturePath),
  })

  return {
    nav: preview.navigation.map((item) => ({
      children: (item.children ?? []).map((child) => ({
        id: child.id,
        operationId: child.operationId,
        path: child.path,
        title: child.title,
      })),
      id: item.id,
      path: item.path,
      title: item.title,
    })),
    pages: preview.pages
      .map((page) => ({
        bytes: Buffer.byteLength(JSON.stringify(page.content)),
        id: page.id,
        kind: page.kind,
        operationId: page.operationId,
        sha256: sha256(JSON.stringify(page.content)),
        sourceArtifactPath: page.sourceArtifactPath,
        title: page.title,
      }))
      .sort((left, right) => left.id.localeCompare(right.id)),
  }
}

/**
 * Run parity entry for regression verification.
 * @param entry - Selected manifest, contract or documentation entry.
 * @returns A Promise resolving to the declared result after owned asynchronous work completes.
 */
const runParityEntry = async (entry: PositiveParityEntry) =>
  withParityTempDir(entry.id, async (outputPath) => {
    const fixturePath = path.join(fixtureRoot, entry.fixture)
    const cwd = process.cwd()
    process.chdir(packageRoot)

    const [client] = await createClient({
      ...entry.userConfig,
      input: fixturePath,
      output: {
        format: false,
        lint: false,
        path: outputPath,
      },
    }).finally(() => {
      process.chdir(cwd)
    })

    if (!client) {
      throw new Error(`Parity entry "${entry.id}" did not return a client.`)
    }

    /**
     * Artifacts for regression verification.
     */
    const artifacts = [...(client.generatedArtifacts ?? [])].sort(
      (left, right) => left.path.localeCompare(right.path),
    )

    /**
     * File tree for regression verification.
     */
    const fileTree = [...(client.generatedFileTree ?? [])].sort((left, right) =>
      left.path.localeCompare(right.path),
    )

    /**
     * Operations for regression verification.
     */
    const operations = client.services.reduce(
      (count, service) => count + service.operations.length,
      0,
    )

    return {
      artifacts: artifacts.map(compactArtifact),
      baselineRevision,
      configIdentity: entry.configIdentity,
      counts: {
        artifacts: artifacts.length,
        fileTree: fileTree.length,
        issues: client.issues?.length ?? 0,
        models: client.models.length,
        operations,
        services: client.services.length,
      },
      docsPreview: await compactDocsPreview(
        fixturePath,
        client,
        artifacts,
        typeof entry.userConfig.client === 'string'
          ? entry.userConfig.client
          : entry.userConfig.client.name,
      ),
      fileTree: fileTree.map((file) => ({
        bytes: Buffer.byteLength(file.content),
        language: file.language,
        name: file.name,
        path: file.path,
        sha256: sha256(file.content),
      })),
      files: await generatedFiles(outputPath),
      fixture: {
        path: entry.fixture,
        sha256: sha256(await readFile(fixturePath)),
      },
      id: entry.id,
      issues: (client.issues ?? []).map(compactIssue),
      paths: artifacts.map((artifact) => artifact.path),
    }
  })

/**
 * Build parity manifest while retaining the regression verification conventions.
 * @returns A Promise resolving to the declared result after owned asynchronous work completes.
 */
export const generateParityManifest = async () => {
  const entries = []

  for (const entry of positiveParityEntries) {
    entries.push(await runParityEntry(entry))
  }

  return {
    baselineRevision,
    entries: entries.sort((left, right) => left.id.localeCompare(right.id)),
    manifestVersion: 1,
  }
}
