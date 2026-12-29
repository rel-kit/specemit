/**
 * Spec for SDK generation over contracts that carry keywords the generator
 * cannot express exactly. One fixture combines the constructs that stopped
 * generation on public contracts: `not`, `patternProperties`,
 * `contentEncoding`, an untyped `enum`, inline enums on properties named
 * `default` and `object`, a dictionary whose value type has its own
 * dependencies, response `links` and `callbacks`. The real generator runs in
 * dry-run mode, which also compiles every generated file, so a successful run
 * proves the output is valid TypeScript. A second fixture checks that a
 * document the parser cannot read fails with the reason and its pointer.
 */
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { expect, it } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import * as Layer from 'effect/Layer'
import { ConfigurationService } from '@specemit/sdk-generator-config'
import { toGenerationIssuesError } from '@specemit/sdk-generator-shared/generator/effect-core/GeneratorErrors'
import { createClientEffect, GeneratorLive } from '../../src/index'

/** Rendering owns its compiler, templates and per-invocation configuration. */
const rendering = Layer.merge(GeneratorLive, ConfigurationService.layer)

/**
 * Generate the SDK for one fixture contract without writing files.
 * @param name - File name under `tests/fixtures/openapi`.
 * @returns A lazy Effect yielding the generated clients, or failing with the generator's typed error.
 */
const generateFixture = (name: string) =>
  Effect.suspend(() =>
    createClientEffect({
      input: JSON.parse(
        readFileSync(
          fileURLToPath(
            new URL(`../fixtures/openapi/${name}`, import.meta.url),
          ),
          'utf8',
        ),
      ),
      output: 'real-world-contract',
      dryRun: true,
    }),
  )

it.effect(
  'generates with warnings instead of failing on narrowing keywords',
  () =>
    Effect.gen(function* () {
      const [client] = yield* generateFixture(
        'narrowing-and-annotation-keywords.json',
      )
      const issues = client?.issues ?? []
      expect(issues.filter((issue) => issue.blocking)).toEqual([])
      expect(
        issues.map((issue) => [issue.code, issue.sourceLocation?.pointer]),
      ).toEqual(
        expect.arrayContaining([
          ['unsupported-schema-feature', '/components/schemas/Firewall/not'],
          [
            'unsupported-schema-feature',
            '/components/schemas/Firewall/properties/labels/patternProperties',
          ],
          [
            'unsupported-operation-feature',
            '/paths/~1firewalls/post/callbacks',
          ],
          [
            'unsupported-operation-feature',
            '/paths/~1firewalls/post/responses/200/links',
          ],
          [
            'SCHEMA_INPUT_CONSTRAINT_NOT_ENFORCED',
            '/components/schemas/Firewall/properties/labels/patternProperties',
          ],
        ]),
      )
      expect(new Set(issues.map((issue) => issue.severity))).toEqual(
        new Set(['warning']),
      )
    }).pipe(Effect.provide(rendering)),
)

it.effect(
  'declares reserved enum names and dictionary value dependencies',
  () =>
    Effect.gen(function* () {
      const [client] = yield* generateFixture(
        'narrowing-and-annotation-keywords.json',
      )
      const types = (client?.generatedArtifacts ?? [])
        .filter((artifact) => artifact.path.endsWith('.types.ts'))
        .map((artifact) => String(artifact.content))
        .join('\n')
      expect(types).toContain("export type _default = 'allow' | 'deny'")
      expect(types).toContain("export type _object = 'firewall'")
      expect(types).toMatch(/export type CounterPolicy = \{/)
      const schemas = (client?.generatedArtifacts ?? [])
        .filter((artifact) => artifact.path.endsWith('.schemas.ts'))
        .map((artifact) => String(artifact.content))
        .join('\n')
      expect(schemas).toContain('Expected a value that does not match')
    }).pipe(Effect.provide(rendering)),
)

it.effect('reports why and where a document could not be parsed', () =>
  Effect.gen(function* () {
    const failure = yield* generateFixture('parameter-without-name.json').pipe(
      Effect.flip,
    )
    const [issue] = toGenerationIssuesError(failure).issues
    expect(issue?.code).toBe('sdk-parse-failed')
    expect(issue?.sourceLocation?.pointer).toBe(
      '/paths/~1config-maps~1{name}/patch',
    )
    expect(issue?.message).toMatch(
      /^Unable to parse OpenAPI input at \/paths\/~1config-maps~1\{name\}\/patch: .+/,
    )
  }).pipe(Effect.provide(rendering)),
)
