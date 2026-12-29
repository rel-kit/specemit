/**
 * Spec for the default MCP project name (issue 52): the API title as a slug
 * followed by `-mcp`, within the generator's 70-character limit, with
 * `generated-api-mcp` when the title gives no usable slug.
 */
import { expect, it } from '@effect/vitest'
import { mcpServerName } from '../../src/targets/mcp.name'

it('builds a slug from the title and appends -mcp', () => {
  expect(mcpServerName('Tabby API Reference')).toBe('tabby-api-reference-mcp')
  expect(mcpServerName('Swagger Petstore - OpenAPI 3.0')).toBe(
    'swagger-petstore-openapi-3-0-mcp',
  )
  expect(mcpServerName('Acme MCP')).toBe('acme-mcp')
})

it('keeps accented letters as their base letter', () => {
  expect(mcpServerName('Café Münster API')).toBe('cafe-munster-api-mcp')
  expect(mcpServerName('Señor Ångström')).toBe('senor-angstrom-mcp')
})

it('keeps the generator name limit', () => {
  const name = mcpServerName('A very long title '.repeat(10))
  expect(name).toMatch(/^[a-z][a-z0-9-]{0,69}$/)
  expect(name.endsWith('-mcp')).toBe(true)
})

it('falls back when the title gives no usable slug', () => {
  expect(mcpServerName(undefined)).toBe('generated-api-mcp')
  expect(mcpServerName('  ')).toBe('generated-api-mcp')
  expect(mcpServerName('123 API')).toBe('generated-api-mcp')
  expect(mcpServerName('واجهة')).toBe('generated-api-mcp')
})
