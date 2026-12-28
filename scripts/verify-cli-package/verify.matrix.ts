/**
 * The fixed inputs of the verification: which runtimes run the CLI, which
 * specifications and targets are generated, and what the packed tarball must
 * and must not contain. Plain data, so the workflow reads as a sequence of
 * checks and a maintainer changes coverage here only.
 */
import type { Fixture, RuntimeName } from './verify.types'

/** Runtimes the packed CLI is launched with, in report order. */
export const runtimeNames: ReadonlyArray<RuntimeName> = ['node', 'bun']

/**
 * Specifications generated under every runtime. `petstore.json` is the second
 * OpenAPI 3.0 Petstore; the Swagger 2.0 document is the legacy fixture the
 * upload tests use, so the 2.0 → 3.1 upgrade is covered end to end.
 */
export const fixtures: ReadonlyArray<Fixture> = [
  {
    id: 'petstore-v3',
    path: 'packages/sdk-generator/fixtures/petstore-v3.json',
  },
  { id: 'petstore', path: 'packages/sdk-generator/fixtures/petstore.json' },
  {
    id: 'swagger-2',
    path: 'packages/sdk-generator/fixtures/upload-docs-demo-invalid/unsupported-openapi-version.json',
  },
]

/** Targets passed to `generate`; `openapi` is produced by `convert` in the same folder. */
export const generateTargets: ReadonlyArray<string> = [
  'sdk',
  'docs',
  'scalar',
  'postman',
  'mcp',
]

/** Every command `--help` must list (task 9.1 and the command-surface requirement). */
export const helpCommands: ReadonlyArray<string> = [
  'init',
  'generate',
  'sdk',
  'docs',
  'scalar',
  'postman',
  'mcp',
  'convert',
  'inspect',
  'schema',
  'preview',
]

/** Files the tarball must contain. */
export const requiredFiles: ReadonlyArray<string> = [
  'package.json',
  'README.md',
  'dist/bin.js',
  'dist/index.js',
  'dist/index.d.ts',
  'dist/assets/preview/index.html',
  'dist/assets/preview/licenses.md',
  'dist/assets/preview/font-licenses.txt',
  'dist/assets/scalar/index.html',
  'dist/assets/scalar/api-reference/standalone.js',
]

/** Folders that must hold at least one file in the tarball. */
export const requiredFolders: ReadonlyArray<string> = [
  'dist/assets/sdk/',
  'dist/assets/mcp/',
  'dist/assets/scalar/',
  'dist/assets/preview/assets/',
]

/** Path fragments that must not appear anywhere in the tarball. */
export const forbiddenFragments: ReadonlyArray<string> = [
  'src/',
  'tests/',
  'node_modules/',
  'tsup.config',
  'tsconfig',
  'vitest',
  'metafile',
  '.spec.',
  '.test.',
  '.env',
]
