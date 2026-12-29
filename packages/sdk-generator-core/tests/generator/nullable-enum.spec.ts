/**
 * Regression for `enum` schemas that may be `null`. OpenAPI 3.0 writes
 * `nullable: true` next to an `enum`; canonicalization upgrades that to
 * `type: [T, 'null']` and adds `null` to the `enum` (see `nullable-enum.ts`
 * in the specification package and its spec). This spec covers the generator
 * side for the shapes it can receive: the upgraded form, a raw 3.0 schema, and
 * a 3.1 schema whose `type` lists `null` while its `enum` does not.
 *
 * The SDK is generated from `nullable-enum.json`, its Zod validators are
 * imported and real values are parsed. The invariant is that the validator
 * accepts `null` exactly when the generated TypeScript type includes it, for
 * component schemas (emitted from the contract) and for inline schemas
 * (emitted from the parsed model) alike.
 */
import { expect, it } from '@effect/vitest'
import {
  accepts,
  withGeneratedSchemas,
  type GeneratedResource,
} from './generated-schemas-harness'

/**
 * Run a spec body against the validators generated for the issues resource.
 * @param use - Receives the registry and generated sources; see the harness.
 * @returns A lazy Effect with the generator, platform and scope provided.
 */
const withIssues = (use: (generated: GeneratedResource) => void) =>
  withGeneratedSchemas(
    'nullable-enum.json',
    'resources/issues/issues',
    'issuesSchemas',
    use,
  )

it.live(
  'accepts null where the enum or `nullable: true` admits it',
  () =>
    withIssues(({ schemas, typesSource }) => {
      for (const { output } of [schemas.getIssue!, schemas.closeIssue!]) {
        expect(accepts(output, { state_reason: null })).toBe(true)
        expect(accepts(output, { state_reason: 'completed' })).toBe(true)
        expect(accepts(output, { state_reason: 'bogus' })).toBe(false)
        expect(accepts(output, { state_reason: 7 })).toBe(false)
      }
      const component = schemas.getIssue!.output
      expect(accepts(component, { legacy_reason: null })).toBe(true)
      expect(accepts(component, { legacy_reason: 'not_planned' })).toBe(true)
      expect(accepts(component, { legacy_reason: 'bogus' })).toBe(false)
      expect(typesSource).toContain(
        "state_reason?: 'completed' | 'not_planned' | null;",
      )
      expect(typesSource).toContain(
        "legacy_reason?: 'completed' | 'not_planned' | null;",
      )
    }),
  60_000,
)

it.live(
  'keeps null out of both type and validator when a 3.1 enum omits it',
  () =>
    withIssues(({ schemas, typesSource }) => {
      for (const { output } of [schemas.getIssue!, schemas.closeIssue!]) {
        expect(accepts(output, { lock_reason: 'spam' })).toBe(true)
        expect(accepts(output, { lock_reason: null })).toBe(false)
        expect(accepts(output, { lock_reason: 'bogus' })).toBe(false)
      }
      expect(typesSource).toContain("lock_reason?: 'spam' | 'resolved';")
      expect(typesSource).not.toContain("'spam' | 'resolved' | null")
    }),
  60_000,
)
