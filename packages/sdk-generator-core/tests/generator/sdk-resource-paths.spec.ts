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
 * @returns The placement the allocator takes, on the path the two names spell.
 */
const placed = (
  namespaceName: string,
  resourceName: string,
  operationName = 'list',
) => ({
  namespaceName,
  resourceName,
  operationName,
  path:
    namespaceName === resourceName
      ? `/${namespaceName}`
      : `/${namespaceName}/${resourceName}`,
})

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

it('renames a sibling whose class, registry or file would repeat (issue 65)', () => {
  const lookup = allocateSdkResourcePaths([
    placed('items', 'headers1'),
    placed('items', 'headers-1'),
    placed('items', 'parts'),
  ])
  expect(lookup('items', 'headers1')?.resourceName).toBeUndefined()
  expect(lookup('items', 'headers-1')?.resourceName).toBe('headers11')
  expect(lookup('items', 'parts')?.resourceName).toBeUndefined()
})

it('renames a look-alike namespace and its direct resource together', () => {
  const lookup = allocateSdkResourcePaths([
    placed('logs1', 'logs1'),
    placed('logs-1', 'logs-1'),
    placed('logs-1', 'entries'),
  ])
  expect(lookup('logs1', 'logs1')?.namespaceName).toBeUndefined()
  expect(lookup('logs-1', 'logs-1')).toEqual({
    namespaceProperty: 'logs11',
    resourceProperty: 'logs11',
    isDirect: true,
    namespaceName: 'logs11',
    resourceName: 'logs11',
  })
  expect(lookup('logs-1', 'entries')?.namespaceName).toBe('logs11')
  expect(lookup('logs-1', 'entries')?.resourceName).toBeUndefined()
})

it('chooses the same names whatever order the paths come in (issue 65)', () => {
  const placements = [
    placed('items', 'headers-1'),
    placed('items', 'headers1'),
    placed('items', 'parts-2'),
    placed('items', 'Parts2'),
    placed('logs-1', 'logs-1'),
    placed('logs1', 'logs1'),
  ]
  const chosen = (list: typeof placements) => {
    const lookup = allocateSdkResourcePaths(list)
    return placements.map(({ namespaceName, resourceName }) =>
      lookup(namespaceName, resourceName),
    )
  }
  const forward = chosen(placements)
  expect(chosen([...placements].reverse())).toEqual(forward)
  // The name that already is the identifier keeps it; otherwise the lower raw path does.
  expect(forward.map((path) => path?.resourceProperty)).toEqual([
    'headers11',
    'headers1',
    'parts21',
    'parts2',
    'logs11',
    'logs1',
  ])
})
