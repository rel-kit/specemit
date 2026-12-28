/**
 * Spec for the two size limits of an MCP selection (issue #15): more than 100
 * operations need an acknowledgement, and more than 500 are refused whether
 * acknowledged or not. Both diagnostics state how many operations were
 * selected and the limit that applies, so the caller can narrow the selection.
 */
import { describe, expect, it } from '@effect/vitest'
import { selectMcpOperations } from '../../src/generator/artifact-workflows/selection'

/**
 * Minimal read operations for selection.
 * @param count - Number of operations.
 * @returns Operations `GET /items/{n}` tagged `items`, the first half also tagged `first`.
 */
const operations = (count: number) =>
  Array.from({ length: count }, (_, index) => ({
    operationId: `getItem${index}`,
    key: `GET /items/${index}`,
    method: 'GET',
    tags: index < count / 2 ? ['items', 'first'] : ['items'],
    operation: {},
  }))

/**
 * Error diagnostics of a selection.
 * @param count - Number of operations offered.
 * @param options - Selection options.
 * @returns Code and message of each error.
 */
const errors = (
  count: number,
  options: Parameters<typeof selectMcpOperations>[1] = {},
) =>
  selectMcpOperations(operations(count), options)
    .diagnostics.filter((diagnostic) => diagnostic.severity === 'error')
    .map((diagnostic) => [diagnostic.code, diagnostic.message])

describe('MCP selection size limits', () => {
  it('refuses a selection over the cap even when acknowledged, naming both numbers', () => {
    expect(errors(501, { acknowledgeLargeSelection: true })).toEqual([
      [
        'MCP_TOOL_LIMIT',
        '501 operations are selected, but one MCP server holds at most 500 tools.',
      ],
    ])
  })

  it('accepts exactly the cap when acknowledged', () => {
    expect(errors(500, { acknowledgeLargeSelection: true })).toEqual([])
  })

  it('asks for the acknowledgement above 100 and states the count and the cap', () => {
    expect(errors(101)).toEqual([
      [
        'MCP_SELECTION_ACKNOWLEDGEMENT',
        '101 operations are selected. Acknowledge the large tool count before generating more than 100 tools (at most 500).',
      ],
    ])
    expect(errors(100)).toEqual([])
  })

  it('a narrowed selection of an oversized contract is accepted', () => {
    const selection = selectMcpOperations(operations(900), {
      tags: ['first'],
      acknowledgeLargeSelection: true,
    })
    expect(selection.selected).toHaveLength(450)
    expect(
      selection.diagnostics.some(
        (diagnostic) => diagnostic.severity === 'error',
      ),
    ).toBe(false)
  })
})
