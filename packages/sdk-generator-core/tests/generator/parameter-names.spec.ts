/**
 * Regression for parameters whose wire names produce the same identifier
 * (issue 51). Twilio declares `DateSent`, `DateSent<` and `DateSent>`; the
 * SDK named them `dateSent`, `dateSent1`, `dateSent2` and said nothing. The
 * SDK generated from `parameter-names-with-operators.json` spells the
 * operator out, as the MCP target does, keeps the wire names exact and
 * reports each rename in one warning per operation.
 */
import { expect, it } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import {
  contentOf,
  generateFixture,
  rendering,
} from './generated-names-harness'

/** The SDK generated from the fixture, with the generator provided. */
const generated = generateFixture('parameter-names-with-operators.json').pipe(
  Effect.provide(rendering),
)

/** Path of the one resource the fixture generates. */
const resource = 'resources/messages/messages'

it.live(
  'names a colliding parameter after its operator and keeps the wire name',
  () =>
    Effect.gen(function* () {
      const { files } = yield* generated
      const schemas = contentOf(files, `${resource}.schemas.ts`)
      for (const name of ['dateSent', 'dateSentLt', 'dateSentGt', 'pageSize'])
        expect(schemas).toContain(`"${name}": z.optional(`)
      expect(schemas).not.toMatch(/dateSent\d/)
      const source = contentOf(files, `${resource}.ts`)
      expect(source).toMatch(/'DateSent<': data\.dateSentLt/)
      expect(source).toMatch(/'DateSent>': data\.dateSentGt/)
      expect(source).toMatch(/DateSent: data\.dateSent\b/)
      expect(source).toMatch(/PageSize: data\.pageSize/)
    }),
  60_000,
)

it.live(
  'names a parameter after its location when only the location differs',
  () =>
    Effect.gen(function* () {
      const { files } = yield* generated
      const schemas = contentOf(files, `${resource}.schemas.ts`)
      expect(schemas).toContain('"id": z.string(), "idQuery": z.optional(')
      expect(schemas).not.toContain('"id1"')
      expect(contentOf(files, `${resource}.ts`)).toMatch(/id: data\.idQuery/)
    }),
  60_000,
)

it.live(
  'gives the path the plain name even when the query declares it first',
  () =>
    Effect.gen(function* () {
      const { files } = yield* generated
      const schemas = contentOf(files, 'resources/threads/threads.schemas.ts')
      expect(schemas).toMatch(/"id": z\.string\(\)/)
      expect(schemas).toMatch(/"idQuery": z\.optional\(z\.(number|int)/)
    }),
  60_000,
)

it.live(
  'renames neither a form body nor a query parameter called formData beside it',
  () =>
    Effect.gen(function* () {
      const { files } = yield* generated
      // The SDK input calls a request body `body`; the parser calls a form body `formData`.
      const attachments = 'resources/messages/attachments'
      const schemas = contentOf(files, `${attachments}.schemas.ts`)
      expect(schemas).toContain('"body": z.looseObject({"title": z.string()})')
      expect(schemas).toContain('"formData": z.optional(z.string())')
      const source = contentOf(files, `${attachments}.ts`)
      expect(source).toMatch(/formData: data\.formData\b/)
      expect(source).toMatch(/body: data\.body\b/)
    }),
  60_000,
)

it.live(
  'reports the original and generated names of each operation',
  () =>
    Effect.gen(function* () {
      const { issues } = yield* generated
      const renames = issues.filter(
        (issue) => issue.code === 'SDK_PARAMETER_NAME_DISAMBIGUATED',
      )
      expect(
        renames.map((issue) => [
          issue.severity,
          issue.blocking,
          issue.sourceLocation?.pointer,
          issue.message,
        ]),
      ).toEqual([
        [
          'warning',
          false,
          '/paths/~1messages/get',
          'Parameters of GET /messages share the input name "dateSent": query "DateSent<" is "dateSentLt", query "DateSent>" is "dateSentGt". The names sent on the wire are unchanged.',
        ],
        [
          'warning',
          false,
          '/paths/~1messages~1{id}/get',
          'Parameters of GET /messages/{id} share the input name "id": query "id" is "idQuery". The names sent on the wire are unchanged.',
        ],
        [
          'warning',
          false,
          '/paths/~1threads~1{id}/get',
          'Parameters of GET /threads/{id} share the input name "id": query "id" is "idQuery". The names sent on the wire are unchanged.',
        ],
      ])
    }),
  60_000,
)
