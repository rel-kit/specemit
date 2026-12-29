/**
 * Keeps the shared list of `Resource` base members equal to what the
 * generator emits. Nested resource properties and operation names are moved
 * away from the names on `resourceBaseMemberNames`, so a member missing there
 * lets a subclass redeclare it (TS2416), and a name that no base class
 * declares renames operations for nothing.
 *
 * The spec generates `resources/resource.ts` for every HTTP client variant
 * and compares the union of the members those classes declare with the list,
 * leaving out `legacyTokenMemberNames`, which the list documents as reserved
 * for names earlier releases used.
 */
import { expect, it } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import {
  legacyTokenMemberNames,
  resourceBaseMemberNames,
} from '@specemit/sdk-generator-shared/generator/generate/resourceBaseMembers'
import { createClientEffect } from '../../src/index'
import { rendering } from './generated-names-harness'

/** HTTP client variants the generator can emit. */
const clientVariants = ['fetch', 'node', 'axios', 'xhr', 'angular'] as const

/** The smallest contract that makes the generator emit a resource. */
const contract = {
  openapi: '3.0.3',
  info: { title: 'Base members', version: '1' },
  paths: {
    '/items': {
      get: {
        operationId: 'listItems',
        responses: { '204': { description: 'None' } },
      },
    },
  },
}

/**
 * List the members a generated class body declares.
 * @param content - Text of `resources/resource.ts`.
 * @returns Names of its fields, accessors and methods of every visibility, without the constructor.
 */
const classMembers = (content: string): string[] =>
  [
    ...content.matchAll(
      /^ {2}(?:(?:private|protected|public|readonly|get|set|async) )*([A-Za-z_$][\w$]*)\s*[<(:=]/gm,
    ),
  ]
    .map((match) => match[1] ?? '')
    .filter((name) => name !== 'constructor')

/**
 * Read the base class members one client variant emits.
 * @param client - HTTP client variant to generate for.
 * @returns A lazy Effect yielding the member names; needs the rendering Layer.
 */
const membersOf = (client: (typeof clientVariants)[number]) =>
  Effect.gen(function* () {
    const [generated] = yield* createClientEffect({
      client,
      input: contract,
      output: 'resource-base-members',
      dryRun: true,
    })
    const base = generated?.generatedArtifacts?.find(
      (file) => file.path === 'resources/resource.ts',
    )
    return classMembers(String(base?.content ?? ''))
  })

it.effect('equals the members every client variant emits', () =>
  Effect.gen(function* () {
    const perVariant = yield* Effect.forEach(clientVariants, membersOf)
    const emitted = [...new Set(perVariant.flat())].sort()
    expect(emitted).toContain('serializePathParam')
    // Only the axios variant declares its option accessors.
    expect(perVariant[0]).not.toContain('getAxiosOptions')
    expect(perVariant[2]).toContain('getAxiosOptions')
    const listed = resourceBaseMemberNames
      .filter((name) => !legacyTokenMemberNames.includes(name))
      .sort()
    expect(listed).toEqual(emitted)
  }).pipe(Effect.provide(rendering)),
)

it('holds no name twice', () => {
  expect(new Set(resourceBaseMemberNames).size).toBe(
    resourceBaseMemberNames.length,
  )
})
