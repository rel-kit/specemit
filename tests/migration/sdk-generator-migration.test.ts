import { access } from 'node:fs/promises'
import { describe, expect, test } from 'bun:test'

import { workspacePath } from '../helpers/workspace-package'

/**
 * Check the current workspace layout without writing generated output.
 * @param segments - Repository-relative workspace and leaf path segments.
 * @returns True when the named source, fixture or template owner exists.
 */
const pathExists = async (...segments: string[]): Promise<boolean> => {
  try {
    await access(workspacePath(...segments))
    return true
  } catch {
    return false
  }
}

/** Existing facade import paths remain available after domain extraction. */
const requiredGeneratorPaths = [
  'src/generator/compiler/index.ts',
  'src/generator/generate/output.ts',
  'src/generator/generate/utils/handlebars.ts',
  'src/index.ts',
  'src/openapi/index.ts',
  'src/types/config.ts',
]

/** The SDK template workspace retains its existing TypeScript template pack. */
const requiredTemplatePackagePaths = [
  'package.json',
  'src/index.ts',
  'src/typescript/register.ts',
  'src/typescript/templates/client.hbs',
  'src/typescript/templates/core/ApiError.hbs',
  'src/typescript/templates/core/fetch/request.hbs',
  'src/typescript/templates/core/functions/getUrl.hbs',
  'src/typescript/templates/core/xhr/sendRequest.hbs',
]

/** Canonical parser and documentation fixtures stay in the facade workspace. */
const requiredFixturePaths = [
  'fixtures/articles-v3.json',
  'fixtures/petstore-expanded-v3.json',
  'fixtures/petstore-v3.json',
  'fixtures/petstore.json',
  'fixtures/upload-docs-demo-v3.json',
  'fixtures/upload-docs-demo-v3.yaml',
  'fixtures/uspto-v3.json',
]

describe('sdk generator migration', () => {
  test('retains generator facade paths and assigns templates to their extracted owners', async () => {
    for (const file of requiredGeneratorPaths) {
      expect(await pathExists('packages/sdk-generator', file)).toBe(true)
    }

    for (const file of requiredTemplatePackagePaths) {
      expect(await pathExists('packages/sdk-generator-templates', file)).toBe(
        true,
      )
    }

    expect(
      await pathExists(
        'packages/sdk-generator',
        'src/generator/generate/__tests__/output.spec.ts',
      ),
    ).toBe(true)

    expect(await pathExists('openapi-sdk')).toBe(false)
    expect(
      await pathExists(
        'packages/sdk-generator-mcp',
        'templates/mcp/index.ts.hbs',
      ),
    ).toBe(true)
    expect(
      await pathExists(
        'packages/sdk-generator-scalar',
        'templates/scalar/index.html',
      ),
    ).toBe(true)
    expect(
      await pathExists(
        'packages/sdk-generator-core',
        'src/generator/compiler/index.ts',
      ),
    ).toBe(true)
    expect(await pathExists('packages/sdk-generator', 'templates/mcp')).toBe(
      false,
    )
  })

  test('retires the 2025 experimental generator after Effect runtime migration', async () => {
    expect(
      await pathExists(
        'packages/sdk-generator',
        ['src', ['legacy', '2025'].join('-')].join('/'),
      ),
    ).toBe(false)
    expect(await pathExists('2025')).toBe(false)
  })

  test('moves current OpenAPI fixtures into the sdk-generator package', async () => {
    for (const fixture of requiredFixturePaths) {
      expect(await pathExists('packages/sdk-generator', fixture)).toBe(true)
    }

    expect(await pathExists('apps/docs', 'server')).toBe(false)
    expect(
      await pathExists('packages/sdk-generator', 'src/sdk-generate-utils.ts'),
    ).toBe(false)
    expect(await pathExists('packages/sdk-generator', 'src/utils/core')).toBe(
      true,
    )
    expect(
      await pathExists('packages/sdk-generator', 'src/types/config.ts'),
    ).toBe(true)
  })
})
