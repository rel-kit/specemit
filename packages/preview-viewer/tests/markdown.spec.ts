/** Spec for how the viewer reads generated Markdown: blocks, nested lists, links, frontmatter and heading ids. */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import { parseMarkdown } from '../src/markdown/blocks'
import { isFileList } from '../src/markdown/file-list'
import { Inline } from '../src/markdown/inline'
import { resolveLink } from '../src/markdown/links'
import {
  headingId,
  parsePageSource,
  unescapeMarkdown,
} from '../src/markdown/text'
import type { DocsPage } from '../src/preview-data.types'

/**
 * A page with an id and nothing else of interest.
 * @param id - Page id.
 * @returns The page.
 */
const page = (id: string): DocsPage => ({
  id,
  kind: 'page',
  title: id,
  file: `docs/reference/${id}.mdx`,
  markdown: '',
})

it('splits a page into blocks in reading order', () => {
  const { blocks } = parseMarkdown(
    [
      '> Ready:',
      '> 3 operations.',
      '## Setup',
      'Some text',
      'on two lines.',
      '| A | B |',
      '| --- | --- |',
      '| 1 | 2 |',
      '```ts title="Usage"',
      '# not a heading',
      '```',
      '```mermaid title="Flow"',
      'graph LR',
      '```',
    ].join('\n'),
  )
  expect(blocks).toMatchObject([
    { kind: 'banner', content: 'Ready: 3 operations.' },
    { kind: 'heading', content: 'Setup', id: 'setup', level: 2 },
    { kind: 'paragraph', content: 'Some text on two lines.' },
    { kind: 'table', headers: ['A', 'B'], rows: [['1', '2']] },
    { kind: 'code', code: '# not a heading', title: 'Usage' },
    { kind: 'mermaid', source: 'graph LR', title: 'Flow' },
  ])
})

it('nests list items by indentation', () => {
  const { blocks } = parseMarkdown(
    ['1. One', '   - Inner', '     - Deep', '2. Two', '', '- Other'].join('\n'),
  )
  expect(blocks).toEqual([
    {
      kind: 'list',
      items: [
        {
          content: 'One',
          ordered: true,
          children: [
            {
              content: 'Inner',
              ordered: false,
              children: [{ content: 'Deep', ordered: false, children: [] }],
            },
          ],
        },
        { content: 'Two', ordered: true, children: [] },
      ],
    },
    {
      kind: 'list',
      items: [{ content: 'Other', ordered: false, children: [] }],
    },
  ])
})

it('shows only nested lists of names as a file tree', () => {
  const itemsOf = (markdown: string) => {
    const [block] = parseMarkdown(markdown).blocks
    return block?.kind === 'list' ? block.items : []
  }
  expect(isFileList(itemsOf('- `docs/`\n  - `index.mdx`'))).toBe(true)
  expect(isFileList(itemsOf('- `status`\n- `limit`'))).toBe(false)
  expect(isFileList(itemsOf('- `docs/`\n  - the overview'))).toBe(false)
})

it('resolves links to pages, headings and web pages, and drops the rest', () => {
  const pages = [page('index'), page('pet/add-pet')]
  const same = [
    'pet/add-pet',
    './pet/add-pet.mdx',
    '/docs/reference/(api)/pet/add-pet?x=1',
  ]
  for (const href of same)
    expect(resolveLink(href, pages)).toEqual({
      kind: 'page',
      pageId: 'pet/add-pet',
    })
  expect(resolveLink('./index.mdx', pages)).toEqual({
    kind: 'page',
    pageId: 'index',
  })
  expect(resolveLink('#setup', pages)).toEqual({ kind: 'heading', id: 'setup' })
  expect(resolveLink('https://example.com', pages)).toEqual({
    kind: 'external',
    href: 'https://example.com',
  })
  for (const href of ['javascript:alert(1)', '//evil.example', 'missing'])
    expect(resolveLink(href, pages)).toBeUndefined()
})

it('reads the title and description and keeps the body', () => {
  expect(
    parsePageSource('---\ntitle: "A \\"b\\""\ndescription: Text\n---\n\n# Hi'),
  ).toEqual({ title: 'A "b"', description: 'Text', body: '# Hi' })
  expect(parsePageSource('# Hi')).toMatchObject({ body: '# Hi' })
})

it('numbers repeated heading ids', () => {
  const used = new Map<string, number>()
  expect(
    ['Error `400`', 'Error 400', '***'].map((text) => headingId(text, used)),
  ).toEqual(['error-400', 'error-400-2', 'section'])
})

it('skips MDX statements but keeps sentences that start like one', () => {
  const statements = [
    "import { Card } from './card'",
    "import Card from './card'",
    "import './card.css'",
    'export const size = 1',
    'export default Layout',
  ]
  expect(parseMarkdown(statements.join('\n')).blocks).toEqual([])
  for (const content of [
    'import data from your bank',
    'export the data as CSV.',
    'export functions are listed below',
  ])
    expect(parseMarkdown(content).blocks).toEqual([
      { kind: 'paragraph', content },
    ])
})

it('resolves backslash escapes of punctuation only', () => {
  expect(unescapeMarkdown('ok \\| more \\*not bold\\*')).toBe(
    'ok | more *not bold*',
  )
  expect(unescapeMarkdown('C:\\temp')).toBe('C:\\temp')
})

it('shows text the generator escaped for MDX as written', () => {
  const { blocks, headings } = parseMarkdown(
    ['## Get \\{id\\} of `\\{x}`', '', ' export \\<T>'].join('\n'),
  )
  expect(headings).toMatchObject([{ text: 'Get {id} of \\{x}' }])
  expect(blocks[1]).toEqual({ kind: 'paragraph', content: 'export \\<T>' })
  const inline = renderToStaticMarkup(
    createElement(Inline, {
      children:
        '\\`a\\` **\\{b\\}** `\\{c}` [\\{d\\}](https://a.dev/&#123;id&#125;)',
      links: {
        resolve: (href) => resolveLink(href, []),
        onSelectPage: () => {},
      },
    }),
  )
  expect(inline).toContain('`a` <strong>{b}</strong> <code>\\{c}</code>')
  expect(inline).toContain('href="https://a.dev/{id}"')
  expect(inline).toContain('>{d}</a>')
})
