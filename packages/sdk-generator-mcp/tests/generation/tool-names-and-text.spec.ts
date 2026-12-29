/**
 * Spec for three MCP defects found on real contracts (issue 50), generated
 * from `tools-without-operation-ids.json`:
 *
 * - a contract without `operationId`s gave every tool a hash suffix
 *   (`getDrip6220Efaa81E2`) while the SDK target named the method `getDrip`;
 *   a tool now takes the method-and-path name unless two operations derive
 *   the same one;
 * - an operation with only a `summary` got `description: ''`;
 * - deprecated operations were left out with `skipped: 0` and no diagnostic.
 *
 * The fixture's security scheme is named `api_key`, which gave the
 * environment variable `SPECEMIT_API_KEY_KEY` (issue 52).
 */
import { expect, it } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import { generateFixture, toolNames, verifyFixture } from './harness'

/** Contract with operations that have no id, a real name collision and two deprecated operations. */
const fixture = 'tools-without-operation-ids.json'

it.effect(
  'names a tool from method and path when the contract has no operationId',
  () =>
    Effect.gen(function* () {
      const names = toolNames(yield* generateFixture(fixture))
      expect(names).toContain('getDrip')
      expect(names).toContain('getStatusByCode')
      expect(names).toContain('createPet')
      // `getHeaders` is a method of every generated resource; the SDK calls the operation `getHeaders1`.
      expect(names).toContain('getHeaders1')
      for (const name of names)
        expect(name).toMatch(/^[A-Za-z_][A-Za-z0-9_]{0,63}$/)
    }),
)

it.effect('keeps the hash only for operations that derive the same name', () =>
  Effect.gen(function* () {
    const names = toolNames(yield* generateFixture(fixture))
    const colliding = names.filter((name) => /^getAb/.test(name))
    expect(colliding).toHaveLength(2)
    expect(new Set(colliding).size).toBe(2)
    for (const name of colliding) expect(name).toMatch(/^getAb[0-9A-Za-z]{12}$/)
    expect(names.filter((name) => /[0-9a-f]{6}/i.test(name))).toEqual(colliding)
  }),
)

it.effect(
  'describes a tool by description, then summary, then method and path',
  () =>
    Effect.gen(function* () {
      const result = yield* generateFixture(fixture)
      const described = Object.fromEntries(
        result.runtimeDefinition.tools.map((tool) => [
          tool.name,
          tool.description,
        ]),
      )
      expect(described.getDrip).toBe('Drips data over a duration')
      expect(described.getStatusByCode).toBe('Calls GET /status/{code}.')
      expect(described.createPet).toBe('Adds a pet to the store.')
      const metadata = result.files
        .filter((file) => file.path.endsWith('.tools.ts'))
        .map((file) => file.content)
        .join('\n')
      expect(metadata).not.toMatch(/description: ''/)
      expect(metadata).toContain("description: 'Drips data over a duration'")
    }),
)

it.effect(
  'counts deprecated operations and names the option that includes them',
  () =>
    Effect.gen(function* () {
      const result = yield* generateFixture(fixture)
      expect(result.deprecatedSkipped).toBe(2)
      expect(toolNames(result)).not.toContain('oldReport')
      expect(
        result.diagnostics.filter(
          (diagnostic) =>
            diagnostic.code === 'MCP_DEPRECATED_OPERATIONS_SKIPPED',
        ),
      ).toEqual([
        {
          code: 'MCP_DEPRECATED_OPERATIONS_SKIPPED',
          severity: 'info',
          phase: 'selection',
          pointer: '/paths/~1legacy/get',
          message:
            '2 deprecated operations were left out of the tools (GET /legacy, DELETE /legacy). Set includeDeprecated to generate tools for them.',
        },
      ])
    }),
)

it.effect('reports nothing when deprecated operations are included', () =>
  Effect.gen(function* () {
    const result = yield* generateFixture(fixture, { includeDeprecated: true })
    expect(result.deprecatedSkipped).toBe(0)
    expect(toolNames(result)).toContain('oldReport')
    expect(
      result.diagnostics.some(
        (diagnostic) => diagnostic.code === 'MCP_DEPRECATED_OPERATIONS_SKIPPED',
      ),
    ).toBe(false)
  }),
)

it.effect('reads the api_key scheme from SPECEMIT_API_KEY', () =>
  Effect.gen(function* () {
    const result = yield* generateFixture(fixture)
    const env = result.files.find((file) => file.path === '.env.example')
    expect(env?.content).toContain('SPECEMIT_API_KEY=')
    expect(env?.content).not.toContain('SPECEMIT_API_KEY_KEY')
  }),
)

it.live(
  'generates a project whose tool names match its SDK methods',
  () =>
    Effect.gen(function* () {
      // The real compiler rejects a tool keyed by a name the SDK does not have.
      const result = yield* verifyFixture(fixture)
      expect(toolNames(result)).toContain('getHeaders1')
    }),
  120_000,
)
