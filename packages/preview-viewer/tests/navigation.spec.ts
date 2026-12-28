/** Spec for the Docs navigation lookups, headings named by an address and the MCP tool input check. */
import { expect, it } from 'vitest'
import {
  containsPage,
  matchEntries,
  orderedPages,
  searchEntries,
} from '../src/docs/navigation'
import { headingFromHash } from '../src/docs/use-active-heading'
import { validateToolInput } from '../src/mcp/validate-input'
import type { DocsData, McpTool } from '../src/preview-data.types'

const docs: DocsData = {
  navigation: [
    { id: 'index', title: 'Overview' },
    {
      id: 'group:pet',
      title: 'pet',
      children: [{ id: 'pet/add', title: 'Add a pet' }],
    },
  ],
  pages: [
    {
      id: 'pet/add',
      kind: 'operation',
      title: 'Add a pet',
      file: 'docs/reference/(api)/pet/add.mdx',
      markdown: 'Creates it.',
      operation: {
        operationId: 'addPet',
        method: 'POST',
        path: '/pet',
        tag: 'pet',
        statuses: ['200'],
      },
    },
    {
      id: 'index',
      kind: 'overview',
      title: 'Overview',
      file: 'docs/reference/index.mdx',
      markdown: 'Mentions /pet too.',
    },
  ],
}

it('orders pages as the sidebar does and finds the group of a page', () => {
  expect(orderedPages(docs).map(({ id }) => id)).toEqual(['index', 'pet/add'])
  const group = docs.navigation[1]
  expect(group && containsPage(group, 'pet/add')).toBe(true)
  expect(group && containsPage(group, 'index')).toBe(false)
})

it('ranks a match in the path before one in the text', () => {
  const entries = searchEntries(docs)
  const ids = (query: string) =>
    matchEntries(entries, query).map(({ pageId }) => pageId)
  expect(ids('/pet')).toEqual(['pet/add', 'index'])
  expect(ids('ADDPET')).toEqual(['pet/add'])
  expect(ids('nothing')).toEqual([])
  expect(ids(' ')).toEqual(['index', 'pet/add'])
})

it('checks tool input against its schema', async () => {
  const tool: McpTool = {
    name: 'getPet',
    description: '',
    method: 'GET',
    path: '/pet/{id}',
    inputSchema: {
      type: 'object',
      properties: { id: { type: 'integer' } },
      required: ['id'],
    },
  }
  const check = (input: string) => validateToolInput(tool, {}, input)
  const valid = await check('{"id":1}')
  expect(await check('{"id":"x"}')).not.toBe(valid)
  expect(await check('{')).not.toBe(valid)
})

it('reads the heading of an address, even a malformed one', () => {
  expect(headingFromHash('#caf%C3%A9')).toBe('café')
  expect(headingFromHash('#%E0%A4%A')).toBe('%E0%A4%A')
  expect(headingFromHash('')).toBe('')
})
