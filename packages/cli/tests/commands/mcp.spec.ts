/**
 * Spec for `specemit mcp`: the generated project's file set, tag and
 * read-only selection (only the selected operations become tools), the
 * Dockerfile switch, `--allow-large` against the 100-tool limit, and options
 * recorded in the manifest under the CLI's names.
 */
import { expect, it, vi } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import {
  fixture,
  runCommand,
  snapshot,
  tempDir,
  writeFiles,
} from '../support/harness'
import { manyOperations } from '../support/specs'

/** These specs run real generators (and sometimes `tsc`), so the limit is explicit and generous: 180 s per test. */
vi.setConfig({ testTimeout: 180_000 })

const petstore = fixture('petstore-v3.json')

/** Paths under `mcp/`, without the folder prefix. */
const mcpPaths = (files: Readonly<Record<string, string>>) =>
  Object.keys(files)
    .filter((path) => path.startsWith('mcp/'))
    .map((path) => path.slice(4))
    .sort()

it.effect(
  'generates the project files with a manifest',
  () =>
    Effect.gen(function* () {
      const cwd = yield* tempDir
      const run = yield* runCommand(['mcp', petstore, '-o', 'out'], { cwd })
      expect(run.code).toBe(0)
      const files = yield* snapshot(`${cwd}/out`)
      expect(mcpPaths(files)).toEqual(
        expect.arrayContaining([
          '.env.example',
          'README.md',
          'package.json',
          'tsconfig.json',
          'src/index.ts',
          'src/server.ts',
          'src/mcp/tool-registrar.ts',
          'src/utils/http.ts',
          'src/sdk/resources/pet/pet.tools.ts',
        ]),
      )
      expect(mcpPaths(files)).not.toContain('Dockerfile')
      const manifest = JSON.parse(files['specemit.manifest.json'] ?? '{}')
      expect(manifest.targets.mcp.options).toMatchObject({
        transport: 'stdio',
        name: 'swagger-petstore-openapi-3-0-mcp',
        readOnly: false,
        baseUrl: null,
        dockerfile: false,
      })
    }),
  120_000,
)

it.effect(
  '--read-only --tag pet exposes only read operations tagged pet',
  () =>
    Effect.gen(function* () {
      const cwd = yield* tempDir
      const run = yield* runCommand(
        ['mcp', petstore, '--read-only', '--tag', 'pet', '-o', 'out'],
        { cwd },
      )
      expect(run.code).toBe(0)
      const files = yield* snapshot(`${cwd}/out`)
      const paths = mcpPaths(files)
      expect(paths.some((path) => path.includes('resources/store/'))).toBe(
        false,
      )
      expect(paths.some((path) => path.includes('resources/user/'))).toBe(false)
      const tools = files['mcp/src/sdk/resources/pet/pet.tools.ts'] ?? ''
      expect(tools).toContain('getPetById')
      expect(tools).not.toContain('addPet')
      expect(tools).not.toContain('deletePet')
      const manifest = JSON.parse(files['specemit.manifest.json'] ?? '{}')
      expect(manifest.targets.mcp.options).toMatchObject({
        tags: ['pet'],
        readOnly: true,
      })
    }),
  120_000,
)

it.effect(
  '--operation and --exclude-operation narrow the tools',
  () =>
    Effect.gen(function* () {
      const cwd = yield* tempDir
      const run = yield* runCommand(
        [
          'mcp',
          petstore,
          '--tag',
          'pet',
          '--exclude-operation',
          'deletePet',
          '--method',
          'GET',
          '-o',
          'out',
        ],
        { cwd },
      )
      expect(run.code).toBe(0)
      const tools =
        (yield* snapshot(`${cwd}/out`))[
          'mcp/src/sdk/resources/pet/pet.tools.ts'
        ] ?? ''
      expect(tools).toContain('findPetsByStatus')
      expect(tools).not.toContain('deletePet')
      expect(tools).not.toContain('updatePet')
    }),
  120_000,
)

it.effect(
  '--dockerfile, --transport and --name change the project',
  () =>
    Effect.gen(function* () {
      const cwd = yield* tempDir
      const run = yield* runCommand(
        [
          'mcp',
          petstore,
          '--dockerfile',
          '--transport',
          'both',
          '--name',
          'pets-mcp',
          '-o',
          'out',
        ],
        { cwd },
      )
      expect(run.code).toBe(0)
      const files = yield* snapshot(`${cwd}/out`)
      expect(mcpPaths(files)).toContain('Dockerfile')
      expect(files['mcp/README.md']).toContain('# pets-mcp')
      const manifest = JSON.parse(files['specemit.manifest.json'] ?? '{}')
      expect(manifest.targets.mcp.options).toMatchObject({
        transport: 'both',
        name: 'pets-mcp',
        dockerfile: true,
      })
    }),
  120_000,
)

it.effect(
  'a selection above 100 tools needs --allow-large',
  () =>
    Effect.gen(function* () {
      const cwd = yield* tempDir
      yield* writeFiles(cwd, { 'many.json': manyOperations(101) })
      const refused = yield* runCommand(['mcp', 'many.json', '-o', 'out'], {
        cwd,
      })
      expect(refused.code).toBe(1)
      expect(refused.stderr).toContain('MCP_SELECTION_ACKNOWLEDGEMENT')
      expect(yield* snapshot(`${cwd}/out`)).toEqual({})
      const allowed = yield* runCommand(
        ['mcp', 'many.json', '--allow-large', '-o', 'out'],
        { cwd },
      )
      expect(allowed.code).toBe(0)
    }),
  240_000,
)

it.effect('rejects a method outside the allowed set with exit 2', () =>
  Effect.gen(function* () {
    const cwd = yield* tempDir
    const run = yield* runCommand(['mcp', petstore, '--method', 'FETCH'], {
      cwd,
    })
    expect(run.code).toBe(2)
    expect(run.stderr).toContain('GET')
  }),
)
