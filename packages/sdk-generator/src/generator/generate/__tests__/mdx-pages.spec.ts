/**
 * Every generated `.mdx` page compiles with the MDX compiler Fumadocs uses, for
 * the Petstore fixture and for a specification whose text looks like code. A
 * page must also hold no expression, tag or statement: text of a specification
 * is shown, never run.
 */
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import { createProcessor } from '@mdx-js/mdx'
import { escapeMdx } from '@specemit/sdk-generator-shared/generator/generate/docs/mdx'
import { describe, expect, it } from 'bun:test'
import remarkFrontmatter from 'remark-frontmatter'
import remarkGfm from 'remark-gfm'

import { createClient } from '../../..'

/** The parts of a Markdown syntax tree node the checks read. */
type SyntaxNode = {
  /** Node type, such as `text` or `mdxFlowExpression`. */
  readonly type: string
  /** Text of a leaf. */
  readonly value?: string
  /** Nested nodes. */
  readonly children?: readonly SyntaxNode[]
}

/** Text that MDX would read as an expression, a tag, a comment or a statement. */
const codeLikeTexts = [
  "Use {'Authorization': 'Bearer 'token'}",
  'Path /users/{id} with <token> and List<String>',
  'export every user as {format}',
  'import users from a file',
  'a < b, a <= b, 1 <2 and } alone',
  '<br/> line <a href="https://example.com">link</a> <!-- note -->',
  'See `{id}` and ``a ` {b}`` and an open ` tick {c}',
  'Cell a | b ` {c} | d ` {e}',
  'Call https://example.com/{id}, (www.example.com/{a}/b). Or [docs](https://example.com/{id})',
  'https://example.com<b> and https://example.com\\{x}',
  'https://a.dev/`<b>` and "https://a.dev\\"<c>',
  'Backslash \\{x} \\\\{y} \\',
  '```json { "a": <b> }',
]

const mdx = createProcessor({
  remarkPlugins: [remarkFrontmatter, remarkGfm],
})

/** Every node of a tree. */
const nodesOf = (node: SyntaxNode): SyntaxNode[] => [
  node,
  ...(node.children ?? []).flatMap(nodesOf),
]

/** Compile a page, and return the nodes that would run as code. */
const codeNodes = async (page: string): Promise<string[]> => {
  await mdx.process(page)
  return nodesOf(mdx.parse(page))
    .map(({ type }) => type)
    .filter((type) => type.startsWith('mdx'))
}

/** Generate the reference pages of a specification, by path. */
const referencePages = async (
  input: Record<string, object | string>,
): Promise<Map<string, string>> => {
  const output = await mkdtemp(path.join(os.tmpdir(), 'specemit-mdx-pages-'))
  try {
    const [client] = await createClient({
      client: 'fetch',
      includeTests: false,
      input,
      output: { format: false, lint: false, path: output },
      outputLanguage: 'typescript',
      package: { name: '@demo/mdx-sdk', private: true },
      services: { asClass: false, export: true, operationId: true },
    })
    return new Map(
      (client?.generatedArtifacts ?? []).flatMap((artifact) =>
        artifact.path.endsWith('.mdx')
          ? [[artifact.path, artifact.content] as const]
          : [],
      ),
    )
  } finally {
    await rm(output, { force: true, recursive: true })
  }
}

/** One operation that repeats a text in every field the pages show. */
const operation = (text: string, index: number) => ({
  get: {
    operationId: `read${index}`,
    summary: text,
    description: text,
    tags: [text],
    parameters: [
      {
        name: `q{${index}}<x>`,
        in: 'query',
        description: text,
        schema: { type: 'string', example: text },
      },
    ],
    responses: {
      200: {
        description: text,
        content: {
          'application/json': {
            schema: { type: 'string' },
            examples: { [text]: { summary: text, value: text } },
          },
        },
      },
    },
  },
  post: {
    operationId: `write${index}`,
    summary: text,
    tags: [text],
    security: [{ key: [] }],
    requestBody: {
      description: text,
      content: { 'application/json': { schema: { type: 'string' } } },
    },
    responses: { default: { description: text } },
  },
})

describe('generated MDX pages', () => {
  it('compiles every Petstore page', async () => {
    const fixture = new URL(
      '../../../../fixtures/petstore-v3.json',
      import.meta.url,
    )
    const pages = await referencePages(
      JSON.parse(await readFile(fixture, 'utf8')),
    )
    expect(pages.size).toBe(21)
    for (const [name, page] of pages)
      expect([name, await codeNodes(page)]).toEqual([name, []])
  }, 60_000)

  it.each(codeLikeTexts)(
    'compiles pages that show %p',
    async (text) => {
      const pages = await referencePages({
        openapi: '3.0.3',
        info: { title: text, description: text, version: '1.0 {beta}' },
        servers: [{ url: 'https://example.com/{region}' }],
        tags: [{ name: text, description: text }],
        components: {
          securitySchemes: {
            key: { type: 'apiKey', in: 'header', name: 'X-{Key}<k>' },
          },
        },
        paths: { '/items/{id}': operation(text, 1) },
      })
      expect(pages.size).toBe(4)
      for (const [name, page] of pages)
        expect([name, await codeNodes(page)]).toEqual([name, []])
    },
    60_000,
  )

  it('shows the same text and leaves code alone', () => {
    const page = [
      '---',
      'title: "{a} <b>"',
      '---',
      '',
      'export {a} to <b>, `{c}` and \\{d}',
      '',
      '| `/x/{id}` | <t> |',
      '```ts',
      'const a = <T,>(b: T) => ({ b })',
      '```',
      '',
    ].join('\n')
    expect(escapeMdx(page)).toBe(
      page
        .replace(
          'export {a} to <b>, `{c}` and \\{d}',
          ' export \\{a\\} to \\<b>, `{c}` and \\{d\\}',
        )
        .replace('| <t> |', '| \\<t> |'),
    )
    expect(escapeMdx(escapeMdx(page))).toBe(escapeMdx(page))
    const texts = nodesOf(mdx.parse(escapeMdx('a {b} <c> `{d}`')))
      .map(({ value }) => value)
      .filter((value) => value !== undefined)
    expect(texts).toEqual(['a {b} <c> ', '{d}'])
    expect(escapeMdx('At https://a.dev/{id}, or https://a.dev/x.')).toBe(
      'At `https://a.dev/{id}`, or https://a.dev/x.',
    )
    expect(escapeMdx('[docs](https://a.dev/{id})')).toBe(
      '[docs](https://a.dev/&#123;id&#125;)',
    )
  })
})
