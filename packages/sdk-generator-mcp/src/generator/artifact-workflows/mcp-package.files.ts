/**
 * Writes `package.json`, `tsconfig.json` and the README of an MCP server that
 * is a workspace package. It runs its TypeScript source: with Bun in a Bun
 * repository, otherwise with Node and `jiti`, which has no install script that a
 * package manager could block. Node loads `.env` by a flag, because `jiti` does
 * not. There is no `dev` script: `turbo dev` would start the server with the
 * apps, and a taken port would stop them. Pure.
 */
import { stableJson } from '@specemit/sdk-generator-shared/generator/artifact-workflows/core'
import type { McpPackageOptions } from '@specemit/sdk-generator-shared/generator/artifact-workflows/contracts.types'
import type { ArtifactFile } from '@specemit/sdk-generator-shared/generator/artifact-workflows/types'
import { packageReadme } from './mcp-package.readme'
import type { McpPackageContents, McpPackageInput } from './mcp-package.types'

/** TypeScript version for a repository that has none; the one generated output is tested with. */
const ownTypescriptVersion = '5.5.3'

/**
 * Build the command that starts the server over stdio.
 * @param packageManager - Package manager of the repository.
 * @returns The command, run from the package folder; `--http` selects HTTP.
 */
export const startCommand = (
  packageManager: McpPackageOptions['packageManager'],
): string =>
  packageManager === 'bun'
    ? 'bun run src/index.ts'
    : 'node --env-file-if-exists=.env --import jiti/register src/index.ts'

/**
 * Write the package's manifest.
 * @param options - Package options.
 * @returns The text of `package.json`.
 */
const manifest = (options: McpPackageOptions): string => {
  const command = startCommand(options.packageManager)
  return stableJson({
    name: options.name,
    version: '1.0.0',
    private: true,
    type: 'module',
    // `--env-file-if-exists` needs Node 22.9.
    engines: { node: '>=22.9' },
    scripts: {
      start: `${command} --http`,
      'start:stdio': command,
      ...(options.typeCheckScript
        ? { [options.typeCheckScript]: 'tsc --noEmit' }
        : {}),
    },
    dependencies: {
      [options.sdk.name]: options.sdk.dependencyRange,
      '@modelcontextprotocol/server': '2.0.0',
      '@modelcontextprotocol/hono': '2.0.0',
      '@hono/node-server': '1.19.14',
      hono: '4.12.8',
      zod: '4.4.3',
      ...(options.packageManager === 'bun' ? {} : { jiti: '2.6.1' }),
    },
    devDependencies: {
      typescript: options.typescriptVersion ?? ownTypescriptVersion,
      '@types/node': '20.12.14',
    },
  })
}

/**
 * Write the files at the package's root.
 * @param options - Package options and the resources that have tools.
 * @param contents - What the arranged package contains.
 * @returns `package.json`, `tsconfig.json` and `README.md`.
 */
export const packageFiles = (
  { options, domains }: McpPackageInput,
  contents: McpPackageContents,
): readonly ArtifactFile[] => [
  { path: 'package.json', content: manifest(options) },
  {
    path: 'tsconfig.json',
    content: stableJson({
      compilerOptions: {
        target: 'ES2022',
        module: 'ESNext',
        moduleResolution: 'bundler',
        lib: ['ES2022', 'DOM', 'DOM.Iterable'],
        strict: true,
        skipLibCheck: true,
        noEmit: true,
        types: ['node'],
      },
      include: ['src'],
    }),
  },
  {
    path: 'README.md',
    content: packageReadme(options, {
      ...contents,
      tools: domains.reduce(
        (sum, { operations }) => sum + operations.length,
        0,
      ),
      command: startCommand(options.packageManager),
    }),
  },
]
