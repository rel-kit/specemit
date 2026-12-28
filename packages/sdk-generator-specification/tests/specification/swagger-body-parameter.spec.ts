/**
 * Spec for shared Swagger 2.0 body parameters (Kubernetes). The upgrader
 * leaves a reference to `components.requestBodies` inside the operation's
 * `parameters`; canonicalization moves it to `requestBody` so every generator
 * reads a parameter list that holds parameters only, and reports the repair
 * once with the pointer of the first operation it changed.
 */
import { expect, it } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import { at, canonicalizeFixture, withCode } from './fixture-harness'

it.effect('moves a shared body parameter reference to requestBody', () =>
  Effect.gen(function* () {
    const { document, operations, diagnostics } = yield* canonicalizeFixture(
      'swagger-shared-body-parameter.json',
    )
    const operation = at(document, 'paths', '/configmaps/{name}', 'patch')
    expect(operation.parameters).toEqual([
      { $ref: '#/components/parameters/pretty' },
    ])
    expect(operation.requestBody).toEqual({
      $ref: '#/components/requestBodies/body',
    })
    expect(operations[0]?.parameters.map((item) => item.name)).toEqual([
      'name',
      'pretty',
    ])
    expect(
      withCode(diagnostics, 'SWAGGER_BODY_PARAMETER_REFERENCE_MOVED'),
    ).toEqual([
      expect.objectContaining({
        severity: 'info',
        pointer: '/paths/~1configmaps~1{name}/patch',
      }),
    ])
  }),
)
