import { describe, expect, it } from 'bun:test'

import {
  createDocumentationNodeId,
  createMethodPathOperationKey,
  normalizeDocumentationPath,
  resolveDocumentationOperationIdentities,
} from '../../..'

describe('documentation semantic IDs', () => {
  it('uses the documented stable shapes for every editable node scope', () => {
    expect(
      createDocumentationNodeId({ field: 'title', kind: 'overview' }),
    ).toBe('page:overview/title')
    expect(
      createDocumentationNodeId({
        field: 'description',
        kind: 'tag',
        tag: 'User Profiles',
      }),
    ).toBe('page:tag:user-profiles/description')
    expect(
      createDocumentationNodeId({
        field: 'title',
        kind: 'tag',
        tag: 'User Profiles',
      }),
    ).toBe('page:tag:user-profiles/title')
    expect(
      createDocumentationNodeId({
        field: 'description',
        kind: 'operation',
        operationKey: 'listPets',
      }),
    ).toBe('page:operation:listPets/description')
  })

  it('uses a unique source operation ID before the method/path fallback', () => {
    const identities = resolveDocumentationOperationIdentities([
      { method: 'get', operationId: 'listPets', path: '/pets' },
      { method: 'post', path: 'pets/' },
    ])

    expect(identities).toEqual([
      {
        key: 'listPets',
        methodPath: 'GET /pets',
        operationId: 'listPets',
        source: 'operation-id',
      },
      {
        key: 'POST /pets/',
        methodPath: 'POST /pets/',
        operationId: undefined,
        source: 'method-path',
      },
    ])
    expect(createMethodPathOperationKey(' get ', 'pets//{petId} ')).toBe(
      'GET /pets/{petId}',
    )
    expect(normalizeDocumentationPath('pets//{petId} ')).toBe('/pets/{petId}')
  })

  it('keeps operation-ID identities stable while changing fallback paths', () => {
    const stableKeys = [
      resolveDocumentationOperationIdentities([
        { method: 'get', operationId: 'getProject', path: '/projects/{id}' },
      ])[0]?.key,
      resolveDocumentationOperationIdentities([
        {
          method: 'get',
          operationId: 'getProject',
          path: '/projects/{projectId}',
        },
      ])[0]?.key,
    ]

    expect(stableKeys).toEqual(['getProject', 'getProject'])

    /**
     * Fallback keys for SDK generation.
     */
    const fallbackKeys = resolveDocumentationOperationIdentities([
      { method: 'get', path: '/projects/{id}' },
      { method: 'get', path: '/projects/{projectId}' },
    ]).map((identity) => identity.key)

    expect(fallbackKeys).toEqual([
      'GET /projects/{id}',
      'GET /projects/{projectId}',
    ])
    expect(
      createDocumentationNodeId({
        field: 'description',
        kind: 'operation',
        operationKey: fallbackKeys[0] ?? '',
      }),
    ).not.toBe(
      createDocumentationNodeId({
        field: 'description',
        kind: 'operation',
        operationKey: fallbackKeys[1] ?? '',
      }),
    )
  })

  it('falls back for duplicate source IDs and refuses ambiguous identities', () => {
    const identities = resolveDocumentationOperationIdentities([
      { method: 'get', operationId: 'duplicate', path: '/pets' },
      { method: 'post', operationId: 'duplicate', path: '/pets' },
      { method: 'get', path: '/pets/{id}' },
      { method: 'get', path: '/pets/{id}' },
    ])

    expect(identities.slice(0, 2)).toEqual([
      {
        key: 'GET /pets',
        methodPath: 'GET /pets',
        operationId: 'duplicate',
        source: 'method-path',
      },
      {
        key: 'POST /pets',
        methodPath: 'POST /pets',
        operationId: 'duplicate',
        source: 'method-path',
      },
    ])
    expect(identities.slice(2)).toEqual([
      {
        key: undefined,
        methodPath: 'GET /pets/{id}',
        operationId: undefined,
        source: 'ambiguous',
      },
      {
        key: undefined,
        methodPath: 'GET /pets/{id}',
        operationId: undefined,
        source: 'ambiguous',
      },
    ])
    expect(
      createDocumentationNodeId({
        field: 'description',
        kind: 'operation',
        operationKey: identities[2]?.key ?? '',
      }),
    ).toBeUndefined()
  })
})
