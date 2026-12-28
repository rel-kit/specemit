/**
 * Spec for the property list of composed schemas. The fixture is
 * DigitalOcean's `provider_credential_create` reduced to its shape: an object
 * that requires `kind`, declares it, and narrows it to one literal in each
 * `oneOf` branch. The parser used to copy `kind` from every branch into the
 * object beside the declared one, and the compiler rejected the repeated
 * declarations. The unit cases pin the merge rule for each composition
 * keyword and the tag that owns an operation.
 */
import { expect, it } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import type { Model } from '@specemit/sdk-generator-shared/openapi/common/interfaces/client'
import { mergeCompositionProperties } from '../../src/openapi/common/parser/compositionProperties'
import { operationOwnerTags } from '../../src/openapi/common/parser/operationOwnerTag'
import { generateFixture, rendering } from './generated-names-harness'

/**
 * Build a property model that carries only what the merge reads.
 * @param name - Property name.
 * @param type - Type text, used to tell declarations of one name apart.
 * @returns A property model with empty collections.
 */
const property = (name: string, type: string): Model => ({
  $refs: [],
  base: type,
  description: null,
  enum: [],
  enums: [],
  export: 'generic',
  imports: [],
  in: '',
  isDefinition: false,
  isNullable: false,
  isReadOnly: false,
  isRequired: true,
  link: null,
  name,
  properties: [],
  template: null,
  type,
})

/**
 * Describe merged properties compactly.
 * @param properties - Result of the merge.
 * @returns `name:type` per property, in order.
 */
const summary = (properties: readonly Model[]): string[] =>
  properties.map(({ name, type }) => `${name}:${type}`)

it.effect('declares a property narrowed by oneOf branches once', () =>
  Effect.gen(function* () {
    const { files, issues } = yield* generateFixture(
      'oneof-narrows-required-property.json',
    )
    expect(issues.filter((issue) => issue.blocking)).toEqual([])
    const declaration =
      files
        .filter((file) => file.path.endsWith('.types.ts'))
        .map((file) => file.content)
        .join('\n')
        .split('export type CredentialCreate =')[1]
        ?.split('\nexport ')[0] ?? ''
    expect(declaration.match(/\bkind\??:/g)).toHaveLength(3)
    expect(declaration).toMatch(/\bkind: 'API_KEY' \| 'OAUTH_CLIENT'/)
  }).pipe(Effect.provide(rendering)),
)

it('lets a declared property replace member properties of the same name', () => {
  const required = [property('kind', 'A'), property('kind', 'B')]
  const declared = [property('kind', 'A | B'), property('label', 'string')]
  for (const keyword of ['all-of', 'any-of', 'one-of'] as const) {
    expect(
      summary(
        mergeCompositionProperties({ declared, export: keyword, required }),
      ),
    ).toEqual(['kind:A | B', 'label:string'])
  }
})

it('keeps one member property per name, by composition keyword', () => {
  const required = [
    property('id', 'string'),
    property('kind', 'A'),
    property('kind', 'B'),
  ]
  expect(
    summary(
      mergeCompositionProperties({
        declared: [],
        export: 'all-of',
        required,
      }),
    ),
  ).toEqual(['id:string', 'kind:A'])
  expect(
    summary(
      mergeCompositionProperties({
        declared: [],
        export: 'one-of',
        required,
      }),
    ),
  ).toEqual(['id:string'])
})

it('assigns an operation to its first tag', () => {
  expect(operationOwnerTags(['admin.apps', 'admin'])).toEqual(['admin.apps'])
  expect(operationOwnerTags([])).toEqual(['Default'])
  expect(operationOwnerTags(undefined)).toEqual(['Default'])
})
