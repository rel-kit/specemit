/**
 * Unit checks for two contract readers behind the generated transport options.
 * `resolveNode` follows local `$ref` pointers and must not throw on a token
 * whose percent-encoding is malformed; `acceptHeader` puts JSON first and has
 * to recognise JSON when the media type carries parameters.
 */
import { describe, expect, it } from '@effect/vitest'
import { resolveNode } from '../../src/generator/generate/operationContract'
import { acceptHeader } from '../../src/generator/generate/requestTransport'

describe('operation contract readers', () => {
  it('uses a $ref token as written when its percent-encoding is malformed', () => {
    const discount = { type: 'string' }
    const document = {
      components: { schemas: { '100%': discount, 'a/b c': discount } },
    }
    const follow = ($ref: string) => resolveNode(document, { $ref })
    expect(follow('#/components/schemas/100%')).toBe(discount)
    expect(follow('#/components/schemas/a~1b%20c')).toBe(discount)
    expect(follow('#/components/schemas/%E0%A4%A')).toBeUndefined()
  })

  it('ranks JSON first whatever parameters the media type carries', () => {
    expect(
      acceptHeader([
        'text/csv',
        'application/problem+json; charset=utf-8',
        'Application/JSON; charset=utf-8',
      ]),
    ).toBe(
      'Application/JSON; charset=utf-8, application/problem+json; charset=utf-8, text/csv',
    )
    expect(acceptHeader([])).toBe('*/*')
  })
})
