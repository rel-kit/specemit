/**
 * Spec for `normalizePackageName`: the exported rule gives the name the
 * generated `package.json` holds, so callers can rely on it before generating.
 */
import { expect, it } from '@effect/vitest'
import { renderPackageJson } from '../../src/generator/generate/packageJson'
import { normalizePackageName } from '../../src/generator/generate/packageName'
import type { Config } from '@specemit/sdk-generator-shared/types/config'

/** Names as typed, with the name that is written. */
const cases = [
  ['@acme/petstore', '@acme/petstore'],
  ['  @Acme/Pet Store!! ', '@acme/pet-store'],
  ['my_sdk.v2~beta', 'my_sdk.v2~beta'],
  ['--client--', 'client'],
  ['***', ''],
] as const

it('normalizes names as documented', () => {
  for (const [name, expected] of cases)
    expect(normalizePackageName(name)).toBe(expected)
})

it('gives the name written to package.json', () => {
  for (const [name, expected] of cases) {
    if (expected === '') continue
    // Only the fields the renderer reads for the name are needed here.
    const config = { package: { name }, output: { path: 'sdk' } } as Config
    expect(JSON.parse(renderPackageJson(config)).name).toBe(expected)
  }
})
