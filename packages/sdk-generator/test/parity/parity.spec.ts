import { access } from 'node:fs/promises'
import path from 'node:path'

import { describe, expect, it } from 'bun:test'

import { withParityTempDir } from './parityRunner'

/**
 * Baseline path used by regression verification.
 */
const baselinePath = new URL('./baseline.json', import.meta.url)

/**
 * Manifest writer path used by regression verification.
 */
const manifestWriterPath = new URL('./writeManifest.ts', import.meta.url)
  .pathname

/**
 * Package root used by regression verification.
 */
const packageRoot = path.resolve(import.meta.dir, '../..')

/**
 * Path exists for regression verification.
 * @param filePath - Filesystem path of the source or artifact handled by this operation.
 * @returns A Promise resolving to `boolean`; rejections retain the boundary's error translation.
 */
const pathExists = async (filePath: string): Promise<boolean> =>
  access(filePath).then(
    () => true,
    () => false,
  )

/**
 * Read manifest from clean process for regression verification.
 * @returns A Promise resolving to `any`; rejections retain the boundary's error translation.
 */
const readManifestFromCleanProcess = async () =>
  withParityTempDir('manifest-child', async (dir) => {
    const outputPath = path.join(dir, 'manifest.json')
    const child = Bun.spawn({
      cmd: [process.execPath, manifestWriterPath, outputPath],
      cwd: packageRoot,
      env: process.env,
      stderr: 'pipe',
      stdout: 'pipe',
    })
    const [exitCode, stdout, stderr] = await Promise.all([
      child.exited,
      new Response(child.stdout).text(),
      new Response(child.stderr).text(),
    ])

    if (exitCode !== 0) {
      throw new Error(
        [
          `Parity manifest child exited with ${exitCode}.`,
          stdout.trim(),
          stderr.trim(),
        ]
          .filter(Boolean)
          .join('\n'),
      )
    }

    return JSON.parse(await Bun.file(outputPath).text())
  })

describe('SDK generator parity manifest', () => {
  it('cleans scoped temporary directories on failure', async () => {
    let tempDir = ''

    await expect(
      withParityTempDir('cleanup-failure', async (dir) => {
        tempDir = dir
        throw new Error('forced parity failure')
      }),
    ).rejects.toThrow('forced parity failure')

    expect(tempDir.length).toBeGreaterThan(0)
    expect(await pathExists(tempDir)).toBe(false)
  })

  it('matches the recorded compact baseline twice', async () => {
    const baseline = JSON.parse(await Bun.file(baselinePath).text())
    const first = await readManifestFromCleanProcess()
    const second = await readManifestFromCleanProcess()

    expect(second).toEqual(first)

    /**
     * Docs json for regression verification.
     */
    const docsJson = first.entries.find(
      (entry) => entry.id === 'docs-upload-json',
    )

    /**
     * Docs yaml for regression verification.
     */
    const docsYaml = first.entries.find(
      (entry) => entry.id === 'docs-upload-yaml',
    )

    expect(docsJson).toBeDefined()
    expect(docsYaml).toBeDefined()
    expect(docsYaml?.paths).toEqual(docsJson?.paths)
    expect(docsYaml?.artifacts).toEqual(docsJson?.artifacts)
    expect(docsYaml?.fileTree).toEqual(docsJson?.fileTree)
    expect(docsYaml?.docsPreview).toEqual(docsJson?.docsPreview)

    // A golden refresh may record reviewed bytes only after repeatability and
    // JSON/YAML equivalence pass; updating cannot bypass these invariants.
    if (process.env.UPDATE_SDK_PARITY_BASELINE === '1') {
      await Bun.write(baselinePath, `${JSON.stringify(first, null, 2)}\n`)
      return
    }

    expect(first).toEqual(baseline)
  }, 180_000)
})
