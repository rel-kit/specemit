/**
 * Unit cases for `allocateSdkResourcePaths`, which picks the property names
 * that lead to each resource (issue 58 follow-up). No class may get the same
 * property twice, whatever mix of base members, direct-resource operations
 * and look-alike siblings a contract has, and a namespace that extends
 * nothing renames nothing.
 */
import { expect, it } from '@effect/vitest'
import {
  allocateSdkResourcePaths,
  claimPropertyNames,
  sdkMethodCallPath,
} from '@specemit/sdk-generator-shared/generator/generate/sdkResourcePaths'

/**
 * Describe one operation's place in the SDK.
 * @param namespaceName - Namespace name.
 * @param resourceName - Resource name.
 * @param operationName - Method name; defaults to `list`.
 * @returns The placement the allocator takes.
 */
const placed = (
  namespaceName: string,
  resourceName: string,
  operationName = 'list',
) => ({ namespaceName, resourceName, operationName })

it('keeps free names and gives the rest the lowest free suffix', () => {
  expect(
    claimPropertyNames(['headers', 'headers1', 'parts'], new Set(['headers'])),
  ).toEqual(['headers2', 'headers1', 'parts'])
  expect(claimPropertyNames(['a', 'a', 'a1'], new Set())).toEqual([
    'a',
    'a2',
    'a1',
  ])
})

it('never hands out one property twice under a direct resource', () => {
  const lookup = allocateSdkResourcePaths([
    placed('items', 'items', 'parts'),
    placed('items', 'headers'),
    placed('items', 'headers1'),
    placed('items', 'headers-1'),
    placed('items', 'parts'),
  ])
  const properties = ['headers', 'headers1', 'headers-1', 'parts'].map(
    (resource) => lookup('items', resource)?.resourceProperty,
  )
  expect(properties).toEqual(['headers2', 'headers1', 'headers11', 'parts1'])
  expect(lookup('items', 'items')).toEqual({
    namespaceProperty: 'items',
    resourceProperty: 'items',
    isDirect: true,
  })
})

it('renames nothing in a namespace without a direct resource', () => {
  const lookup = allocateSdkResourcePaths([
    placed('reports', 'headers'),
    placed('reports', 'query'),
  ])
  const path = lookup('reports', 'headers')
  expect(path?.resourceProperty).toBe('headers')
  // Invariant: the placement above registered this pair.
  expect(sdkMethodCallPath(path!, 'list')).toBe('sdk.reports.headers.list')
})

it('moves a namespace away from the entry class members', () => {
  const lookup = allocateSdkResourcePaths([
    placed('client', 'pings'),
    placed('client1', 'pings'),
  ])
  expect(lookup('client', 'pings')?.namespaceProperty).toBe('client2')
  expect(lookup('client1', 'pings')?.namespaceProperty).toBe('client1')
  expect(lookup('other', 'pings')).toBeUndefined()
})
