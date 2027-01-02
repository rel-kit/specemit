/**
 * Spec for the MCP server as a workspace package (monorepo-layout, "MCP package
 * uses the SDK package" and "MCP package runs without a build"): its files, its
 * `package.json` for each package manager, and that it compiles beside the SDK.
 * `runtime.spec.ts` starts it and `differences.spec.ts` covers tools that differ.
 */
import { expect, it, vi } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import { generateFixture, verifyFixture } from '../generation/harness'
import { packageOptions, petstore, sdkName } from './workspace'

/** One case runs the real `tsc`, so the limit is explicit: 120 s per test. */
vi.setConfig({ testTimeout: 120_000 })

/** Node command of the start scripts. */
const nodeCommand =
  'node --env-file-if-exists=.env --import jiti/register src/index.ts'

it.effect('has tools and server files but no SDK code', () =>
  Effect.gen(function* () {
    const { files } = yield* generateFixture(petstore, packageOptions('bun'))
    expect(files.map(({ path }) => path).sort()).toEqual([
      '.env.example',
      'README.md',
      'package.json',
      'src/index.ts',
      'src/mcp/tool-registrar.ts',
      'src/mcp/tool-response.ts',
      'src/server.ts',
      'src/tools/pet/pet.tools.ts',
      'src/tools/store/store.tools.ts',
      'src/tools/user/user.tools.ts',
      'src/utils/http.ts',
      'src/utils/transport.ts',
      'tsconfig.json',
    ])
    const source = files
      .filter(({ path }) => path.endsWith('.ts'))
      .map(({ content }) => content)
      .join('\n')
    expect(source).toContain(`from '${sdkName}/resources/pet/pet.schemas'`)
    expect(source).not.toMatch(/from '\.[^']*(?:\.js|\/sdk\/[^']*)'/)
  }),
)

it.effect.each([
  ['bun', 'bun run src/index.ts'],
  ['npm', nodeCommand],
  ['pnpm', nodeCommand],
  ['yarn', nodeCommand],
] as const)('starts from source in a %s repository', ([manager, command]) =>
  Effect.gen(function* () {
    const { files } = yield* generateFixture(petstore, packageOptions(manager))
    /**
     * Find a generated file.
     * @param name - Path in the package.
     * @returns Its text, or an empty string.
     */
    const contentOf = (name: string) =>
      files.find(({ path }) => path === name)?.content ?? ''
    const manifest = JSON.parse(contentOf('package.json'))
    expect(manifest).toMatchObject({
      name: '@acme/mcp',
      private: true,
      engines: { node: '>=22.9' },
      dependencies: { [sdkName]: 'workspace:*' },
      devDependencies: { typescript: '5.5.3' },
    })
    expect(manifest.scripts).toEqual({
      start: `${command} --http`,
      'start:stdio': command,
      'check-types': 'tsc --noEmit',
    })
    expect(manifest.dependencies.jiti).toBe(
      manager === 'bun' ? undefined : '2.6.1',
    )
    expect(contentOf('README.md')).toContain(`${manager} run start\n`)
    expect(contentOf('README.md')).toContain(`\n${command}\n`)
  }),
)

it.effect('uses the given TypeScript version and no script without one', () =>
  Effect.gen(function* () {
    const { files } = yield* generateFixture(petstore, {
      package: {
        name: '@acme/mcp',
        sdk: { name: sdkName, dependencyRange: '*' },
        packageManager: 'npm',
        typescriptVersion: '~5.9.0',
      },
    })
    const manifest = JSON.parse(
      files.find(({ path }) => path === 'package.json')?.content ?? '{}',
    )
    expect(Object.keys(manifest.scripts)).toEqual(['start', 'start:stdio'])
    expect(manifest.dependencies[sdkName]).toBe('*')
    expect(manifest.devDependencies.typescript).toBe('~5.9.0')
  }),
)

it.effect('type-checks together with the SDK package', () =>
  Effect.gen(function* () {
    const { files } = yield* verifyFixture(petstore, packageOptions('npm'))
    expect(files.some(({ path }) => path.startsWith('node_modules/'))).toBe(
      false,
    )
  }),
)
