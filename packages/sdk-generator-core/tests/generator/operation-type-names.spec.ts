/**
 * Spec for the public type names of generated operations. Every fixture is a
 * minimal contract named after the behavior it protects, taken from public
 * APIs whose SDKs did not compile: a path with adjacent single-letter
 * parameters (httpbin), an operation with two tags (Slack and merged Postman
 * requests), and operations whose derived names collide with each other and
 * with a schema (Plaid, DigitalOcean). The real generator runs in dry-run
 * mode; the spec then checks that the barrel and `types/tree.ts` only import
 * names their target files declare and that no name is exported twice.
 */
import { expect, it } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import {
  contentOf,
  declaredNames,
  generateFixture,
  reExportedNames,
  rendering,
  repeated,
  unresolvedReferences,
} from './generated-names-harness'

/** Fixtures whose generated names must agree across files. */
const fixtures = [
  'adjacent-single-letter-path-parameters.json',
  'operation-with-two-tags.json',
  'colliding-operation-type-names.json',
] as const

it.effect.each(fixtures)(
  '%s: imports match declarations and no name is exported twice',
  (fixture) =>
    Effect.gen(function* () {
      const { files, issues } = yield* generateFixture(fixture)
      expect(issues.filter((issue) => issue.blocking)).toEqual([])
      expect(unresolvedReferences(files, 'types/tree.ts')).toEqual([])
      expect(unresolvedReferences(files, 'index.ts')).toEqual([])
      const barrel = { path: 'index.ts', content: contentOf(files, 'index.ts') }
      expect(repeated(reExportedNames(barrel))).toEqual([])
      const typeFiles = files.filter((file) => file.path.endsWith('.types.ts'))
      expect(typeFiles.length).toBeGreaterThan(0)
      expect(
        repeated(typeFiles.flatMap((file) => declaredNames(file.content))),
      ).toEqual([])
    }).pipe(Effect.provide(rendering)),
)

it.effect(
  'keeps the declared casing for adjacent single-letter parameters',
  () =>
    Effect.gen(function* () {
      const { files } = yield* generateFixture(fixtures[0])
      const types = 'resources/links/dynamic-data.types.ts'
      expect(declaredNames(contentOf(files, types))).toEqual([
        'GetLinksByNbyOffsetInput',
        'GetLinksByNbyOffsetResponse',
      ])
      expect(contentOf(files, 'types/tree.ts')).toContain(
        "import type { GetLinksByNbyOffsetInput, GetLinksByNbyOffsetResponse } from '../resources/links/dynamic-data.types'",
      )
    }).pipe(Effect.provide(rendering)),
)

it.effect(
  'generates an operation with two tags once, under its first tag',
  () =>
    Effect.gen(function* () {
      const { files } = yield* generateFixture(fixtures[1])
      expect(
        files
          .filter((file) => file.path.endsWith('.types.ts'))
          .map((file) => [file.path, declaredNames(file.content)]),
      ).toEqual([
        [
          'resources/admin-apps-approve/admin-apps.types.ts',
          ['AdminAppsApproveInput', 'AdminAppsApproveResponse'],
        ],
      ])
    }).pipe(Effect.provide(rendering)),
)

it.effect(
  'suffixes names that collide with a schema or another operation',
  () =>
    Effect.gen(function* () {
      const { files } = yield* generateFixture(fixtures[2])
      expect(
        declaredNames(contentOf(files, 'resources/reports/reports.types.ts')),
      ).toEqual(['ReportGetRequest', 'ReportGetInput', 'ReportGetResponse2'])
      expect(
        declaredNames(contentOf(files, 'resources/reports/archive.types.ts')),
      ).toEqual(['ReportGetInput2', 'ReportGetResponse3'])
      expect(declaredNames(contentOf(files, 'shared.types.ts'))).toEqual([
        'ReportGetResponse',
      ])
    }).pipe(Effect.provide(rendering)),
)
