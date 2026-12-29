/**
 * Spec for tool names that must follow the SDK's own renames (issue 50).
 * Every generated resource class inherits `get`, `delete`, `options` and
 * `getHeaders` from its base, so the SDK calls an operation with one of those
 * `operationId`s `delete1`. Tools are keyed by SDK method name: a tool still
 * named `delete` reads a method that does not exist and the project fails to
 * compile. `operation-ids-named-like-resource-methods.json` writes those four
 * ids itself, and has two paths whose method-and-path names pass the
 * 64-character tool name limit.
 */
import { expect, it } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import { generateFixture, toolNames, verifyFixture } from './harness'

/** Contract whose `operationId`s are names of the `Resource` base class. */
const fixture = 'operation-ids-named-like-resource-methods.json'

/** Start of the two method-and-path names that pass the limit. */
const longName = /^getOrganizationsByOrganizationIdDepartments\w+[a-z]{7}$/

it.effect('gives an inherited operationId the name of the SDK method', () =>
  Effect.gen(function* () {
    const names = toolNames(yield* generateFixture(fixture))
    expect(names.filter((name) => !longName.test(name)).sort()).toEqual([
      'delete1',
      'get1',
      'getHeaders1',
      'options1',
    ])
  }),
)

it.effect(
  'cuts a derived name to the tool name limit and keeps it unique',
  () =>
    Effect.gen(function* () {
      const names = toolNames(yield* generateFixture(fixture))
      const long = names.filter((name) => longName.test(name))
      expect(long).toHaveLength(2)
      expect(new Set(long).size).toBe(2)
      for (const name of long) expect(name).toHaveLength(64)
    }),
)

it.live(
  'compiles against the SDK methods it names',
  () =>
    Effect.gen(function* () {
      const result = yield* verifyFixture(fixture)
      expect(toolNames(result)).toContain('delete1')
      expect(toolNames(result)).toContain('getHeaders1')
    }),
  120_000,
)
