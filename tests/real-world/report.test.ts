/**
 * Tests the report: the exit-status rule (0 only when no executed check
 * failed; an unavailable smoke call and skipped steps do not fail, a failed
 * step, input or smoke call does), the totals, and the Markdown rendering of
 * the matrix and the failures section. Pure; nothing is written.
 */
import { describe, expect, test } from 'bun:test'
import {
  buildReport,
  exitCodeFor,
  totalsOf,
} from '../../scripts/validate-real-world/report.build'
import {
  renderMarkdown,
  renderMatrix,
} from '../../scripts/validate-real-world/report.markdown'
import { failing, passing, toolLimit, withoutInput } from './support/results'

const meta = {
  startedAt: '2026-01-01T00:00:00.000Z',
  durationMs: 61_000,
  cli: '/repo/packages/cli/dist/bin.js',
  outDir: '/out',
}

describe('exit-code rule', () => {
  test('0 when every step passed', () => {
    expect(exitCodeFor([passing('a'), passing('b', 'ok')])).toBe(0)
  })

  test('an unavailable smoke call does not fail the run', () => {
    expect(exitCodeFor([passing('a', 'unavailable')])).toBe(0)
  })

  test('a failed step, input or smoke call fails the run', () => {
    expect(exitCodeFor([passing('a'), failing('b', 'mcp', toolLimit)])).toBe(1)
    expect(exitCodeFor([withoutInput('a')])).toBe(1)
    expect(exitCodeFor([passing('a', 'failed')])).toBe(1)
  })

  test('totals count steps, failures and unavailable smoke calls', () => {
    const entries = [
      passing('a', 'unavailable'),
      failing('b', 'mcp', toolLimit),
      withoutInput('c'),
    ]
    expect(totalsOf(entries)).toEqual({
      entries: 3,
      ok: 13,
      failed: 2,
      skipped: 7,
      smokeUnavailable: 1,
    })
    expect(buildReport(meta, entries).exitCode).toBe(1)
  })
})

describe('markdown rendering', () => {
  const entries = [
    passing('petstore3', 'ok'),
    failing('stripe', 'mcp', toolLimit),
    withoutInput('tabby'),
    passing('pokeapi', 'unavailable'),
  ]

  test('the matrix has one row per entry and one mark per check', () => {
    expect(renderMatrix(entries).split('\n')).toEqual([
      '| entry | input | inspect | sdk | docs | scalar | postman | mcp | convert | smoke |',
      '| --- | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: |',
      '| petstore3 | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |',
      '| stripe | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✗ | ✓ | – |',
      '| tabby | ✗ | – | – | – | – | – | – | – | – |',
      '| pokeapi | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ~ |',
    ])
  })

  test('failures list tag, code, pointer and message', () => {
    const markdown = renderMarkdown(buildReport(meta, entries))
    expect(markdown).toContain('## Failures')
    expect(markdown).toContain(
      '- **stripe / mcp**: `Cli.TargetFailed` code `MCP_TOOL_LIMIT` pointer `/paths`: Select at most 500 operations.',
    )
    expect(markdown).toContain('- **tabby / input**: HTTP 404')
    expect(markdown).toContain('4 entries in 61 s')
    expect(markdown).toContain('- pokeapi: unavailable: smoke unavailable')
  })

  test('a clean run has no failures section', () => {
    const markdown = renderMarkdown(buildReport(meta, [passing('a')]))
    expect(markdown).not.toContain('## Failures')
    expect(markdown).not.toContain('## Smoke calls')
  })
})
