import { existsSync, readFileSync, rmSync } from 'node:fs'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'

import { createClient } from './src'

/**
 * Package root used by SDK generation.
 */
const packageRoot = path.resolve(import.meta.dir)

/**
 * Generated root used by SDK generation.
 */
const generatedRoot = path.resolve(packageRoot, 'generated')

/**
 * Fixture path for SDK generation.
 * @param name - Name used by this operation; casing and escaping follow the owning domain rules.
 * @returns The `string` result.
 */
const fixturePath = (name: string) =>
  path.resolve(packageRoot, 'fixtures', name)

/**
 * Generated path for SDK generation.
 * @param name - Name used by this operation; casing and escaping follow the owning domain rules.
 * @returns The `string` result.
 */
const generatedPath = (name: string) => path.resolve(generatedRoot, name)

afterEach(() => {
  rmSync(generatedRoot, {
    force: true,
    recursive: true,
  })
})

describe('index', () => {
  it('parses v2 without issues', async () => {
    await createClient({
      dryRun: true,
      input: fixturePath('petstore.json'),
      output: generatedPath('v2'),
    })
  })

  it('parses v3 without issues', async () => {
    await createClient({
      dryRun: true,
      input: fixturePath('petstore-v3.json'),
      output: generatedPath('v3'),
    })
  })

  it('parses v3-transforms without issues', async () => {
    await createClient({
      client: 'fetch',
      dryRun: true,
      input: fixturePath('petstore-expanded-v3.json'),
      output: generatedPath('v3'),
      types: {
        dates: 'types+transform',
      },
    })
  })

  it('parses an articles v3 fixture without issues', async () => {
    await createClient({
      dryRun: true,
      input: fixturePath('articles-v3.json'),
      output: generatedPath('v3-articles'),
    })
  })

  it('parses a second v3 fixture without issues', async () => {
    await createClient({
      dryRun: true,
      input: fixturePath('uspto-v3.json'),
      output: generatedPath('v3-uspto'),
    })
  })

  it('writes the current TypeScript fetch SDK artifact shape', async () => {
    const output = generatedPath('petstore-fetch')

    const [client] = await createClient({
      client: 'fetch',
      input: fixturePath('petstore-v3.json'),
      output,
    })

    expect(
      client?.generatedArtifacts?.map((artifact) => artifact.path).sort(),
    ).toEqual(
      [
        'README.md',
        'client.ts',
        'core/ApiError.ts',
        'core/ApiRequestOptions.ts',
        'core/ApiResult.ts',
        'core/CancelablePromise.ts',
        'index.ts',
        'core/OpenAPI.ts',
        'core/request.ts',
        'docs/overview.md',
        'docs/pet.md',
        'docs/pet/add-pet.md',
        'docs/pet/delete-pet.md',
        'docs/pet/find-pets-by-status.md',
        'docs/pet/find-pets-by-tags.md',
        'docs/pet/get-pet-by-id.md',
        'docs/pet/update-pet-with-form.md',
        'docs/pet/update-pet.md',
        'docs/pet/upload-file.md',
        'docs/reference/(api)/meta.json',
        'docs/reference/(api)/pet/add-pet.mdx',
        'docs/reference/(api)/pet/delete-pet.mdx',
        'docs/reference/(api)/pet/find-pets-by-status.mdx',
        'docs/reference/(api)/pet/find-pets-by-tags.mdx',
        'docs/reference/(api)/pet/get-pet-by-id.mdx',
        'docs/reference/(api)/pet/meta.json',
        'docs/reference/(api)/pet/update-pet-with-form.mdx',
        'docs/reference/(api)/pet/update-pet.mdx',
        'docs/reference/(api)/pet/upload-file.mdx',
        'docs/reference/(api)/store/delete-order.mdx',
        'docs/reference/(api)/store/get-inventory.mdx',
        'docs/reference/(api)/store/get-order-by-id.mdx',
        'docs/reference/(api)/store/meta.json',
        'docs/reference/(api)/store/place-order.mdx',
        'docs/reference/(api)/user/create-user.mdx',
        'docs/reference/(api)/user/create-users-with-list-input.mdx',
        'docs/reference/(api)/user/delete-user.mdx',
        'docs/reference/(api)/user/get-user-by-name.mdx',
        'docs/reference/(api)/user/login-user.mdx',
        'docs/reference/(api)/user/logout-user.mdx',
        'docs/reference/(api)/user/meta.json',
        'docs/reference/(api)/user/update-user.mdx',
        'docs/reference/index.mdx',
        'docs/reference/meta.json',
        'docs/reference/sdk-configuration.mdx',
        'docs/sdk-configuration.md',
        'docs/store.md',
        'docs/store/delete-order.md',
        'docs/store/get-inventory.md',
        'docs/store/get-order-by-id.md',
        'docs/store/place-order.md',
        'docs/user.md',
        'docs/user/create-user.md',
        'docs/user/create-users-with-list-input.md',
        'docs/user/delete-user.md',
        'docs/user/get-user-by-name.md',
        'docs/user/login-user.md',
        'docs/user/logout-user.md',
        'docs/user/update-user.md',
        'package.json',
        'resources/pet/index.ts',
        'resources/pet/pet.schemas.ts',
        'resources/pet/pet.ts',
        'resources/pet/pet.types.ts',
        'resources/resource.ts',
        'resources/store/index.ts',
        'resources/store/store.schemas.ts',
        'resources/store/store.ts',
        'resources/store/store.types.ts',
        'resources/user/index.ts',
        'resources/user/user.schemas.ts',
        'resources/user/user.ts',
        'resources/user/user.types.ts',
        'schemas.gen.ts',
        'types/tree.ts',
      ].sort(),
    )
    expect(existsSync(path.resolve(output, 'index.ts'))).toBe(true)
    expect(existsSync(path.resolve(output, 'core/request.ts'))).toBe(true)
  })

  it('does not leak Effect imports into generated SDK output', async () => {
    const output = generatedPath('petstore-fetch-no-effect')

    await createClient({
      client: 'fetch',
      input: fixturePath('petstore-v3.json'),
      output,
    })

    const generatedFiles = [
      'index.ts',
      'client.ts',
      'core/request.ts',
      'resources/pet/pet.ts',
    ]

    for (const file of generatedFiles) {
      const content = readFileSync(path.join(output, file), 'utf8')
      expect(content).not.toContain("from 'effect")
      expect(content).not.toContain('from "effect')
    }
  })

  it('does not expose legacy pre-Effect generator APIs', async () => {
    const module = await import('./src')

    expect('SdkGenerator' in module).toBe(false)
    expect('generateLegacyRoutes' in module).toBe(false)
    expect('writeLegacySdk' in module).toBe(false)
  })
})
