import { describe, expect, it } from 'bun:test'

import { renderResponseGroups } from '../docs/content'
import { collectDocsExamples } from '../docs/examples'
import { formatMarkdownExample } from '../docs/markdown'

describe('Postman-derived documentation presentation', () => {
  it('keeps oversized base64 data out of copyable examples', () => {
    const examples = collectDocsExamples(
      {
        example: {
          base64_content: 'A'.repeat(600),
          name: 'example.xlsx',
        },
      },
      undefined,
      'request',
    )

    expect(examples[0]?.value).toEqual({
      base64_content: '<base64 data omitted>',
      name: 'example.xlsx',
    })
    expect(formatMarkdownExample(examples[0]?.value)).not.toContain(
      'A'.repeat(100),
    )
  })

  it('labels missing Postman response contracts as undocumented', () => {
    const rendered = renderResponseGroups([
      {
        description:
          'No response contract was provided because this Postman request has no saved responses.',
        examples: [],
        mediaTypes: [],
        status: 'default',
      },
    ]).join('\n')

    expect(rendered).toContain('### Undocumented responses')
    expect(rendered).not.toContain('### Error responses')
  })
})
