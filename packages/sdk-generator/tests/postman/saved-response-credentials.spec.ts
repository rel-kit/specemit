/**
 * Specs for credentials inside saved response bodies (issue 61 follow-up).
 *
 * `redactSavedResponse` is checked directly: it replaces JSON members and
 * the text of XML elements named like a credential, and it offers a literal
 * to the collection-wide replace map only when the literal is distinctive.
 * A mask (`********`), a value shorter than eight characters and a number
 * are replaced where they stand and nowhere else.
 *
 * `saved-response-credentials.json` is then imported as a whole: the note
 * request repeats the mask, the short value and the number in ordinary text,
 * which must survive, and repeats one real token, which must not.
 */
import { expect, it } from '@effect/vitest'
import { redactSavedResponse } from '@specemit/sdk-generator-postman/generator/artifact-workflows/postman-saved-responses'
import { importFixture } from './postman-harness'

/** Pointer of a saved response node. */
const pointer = '/item/0/response/0'

/**
 * Build the placeholder the import uses for a member name.
 * @param name - Member or element name.
 * @returns The name in braces, so a spec can tell which name produced it.
 */
const placeholder = (name: string): string => `{{${name.toUpperCase()}}}`

it('replaces the text of XML elements named like a credential', () => {
  const node = {
    body: '<s><access_token>at_live_1a2b3c4d5e6f</access_token><ns:password type="plain">hunter2hunter2</ns:password><user>ali</user><token>{{token}}</token><secret> </secret></s>',
  }
  const found = redactSavedResponse(node, pointer, placeholder)
  expect(node.body).toBe(
    '<s><access_token>{{ACCESS_TOKEN}}</access_token><ns:password type="plain">{{PASSWORD}}</ns:password><user>ali</user><token>{{token}}</token><secret> </secret></s>',
  )
  expect(found.map(({ scrub }) => scrub)).toEqual([
    ['at_live_1a2b3c4d5e6f', '{{ACCESS_TOKEN}}'],
    ['hunter2hunter2', '{{PASSWORD}}'],
  ])
  expect(found[0]?.message).toContain('The `access_token` member')
  expect(found[0]?.message).not.toContain('at_live')
})

it('keeps masks, short values and numbers out of the replace map', () => {
  const node = {
    body: '{"password":"********","secret":"abc","token":1234567890,"refresh_token":"rt_live_7a6b5c4d3e2f"}',
  }
  const found = redactSavedResponse(node, pointer, placeholder)
  expect(JSON.parse(node.body)).toEqual({
    password: '{{PASSWORD}}',
    secret: '{{SECRET}}',
    token: '{{TOKEN}}',
    refresh_token: '{{REFRESH_TOKEN}}',
  })
  expect(found.map(({ scrub }) => scrub)).toEqual([
    undefined,
    undefined,
    undefined,
    ['rt_live_7a6b5c4d3e2f', '{{REFRESH_TOKEN}}'],
  ])
})

it('leaves every node that is not a saved response alone', () => {
  const node = { body: '{"password":"hunter2hunter2"}' }
  expect(redactSavedResponse(node, '/item/0/request', placeholder)).toEqual([])
  expect(node.body).toBe('{"password":"hunter2hunter2"}')
})

it('does not replace a mask or a short value elsewhere in the collection', () => {
  const { document, diagnostics } = importFixture(
    'saved-response-credentials.json',
  )
  const output = JSON.stringify({ document, diagnostics })
  // Ordinary text of another request that happens to repeat those values.
  expect(output).toContain('abc ******** 1234567890')
  // A distinctive token is replaced wherever it is repeated.
  expect(output).not.toContain('at_live_1a2b3c4d5e6f')
  expect(output).not.toContain('rt_live_7a6b5c4d3e2f')
  expect(output).not.toContain('hunter2hunter2')
})
