import { describe, expect, it } from 'bun:test'

import {
  getSdkClassName,
  getSdkMethodPath,
  isRedundantResourceName,
  toIdentifier,
  toPascalIdentifier,
} from '../oopUtils'

describe('OOP SDK path naming', () => {
  it('uses SdkClient as the static default SDK class name', () => {
    expect(
      getSdkClassName({
        outputPath: '/tmp/swagger-petstore',
        title: 'Swagger Petstore - OpenAPI 3.0',
      }),
    ).toBe('SdkClient')
  })

  it('allows an explicit configured SDK class name to override the static default', () => {
    expect(
      getSdkClassName({
        configuredName: 'Store API',
        outputPath: '/tmp/swagger-petstore',
        title: 'Swagger Petstore - OpenAPI 3.0',
      }),
    ).toBe('StoreApi')
  })

  it('collapses tag names that repeat the path namespace with generic API suffixes', () => {
    expect(isRedundantResourceName('articles', 'Article API')).toBe(true)
    expect(isRedundantResourceName('users', 'User Service')).toBe(true)
    expect(isRedundantResourceName('projects', 'Reports')).toBe(false)
  })

  it('omits redundant resource segments from SDK method paths', () => {
    expect(
      getSdkMethodPath({
        method: 'POST',
        name: 'createArticle',
        path: '/articles',
        service: 'Article API',
      } as never),
    ).toBe('sdk.articles.createArticle')
  })

  it('uses the namespace directly for single-segment paths', () => {
    expect(
      getSdkMethodPath({
        method: 'GET',
        name: 'health',
        path: '/health',
        service: 'Default',
      } as never),
    ).toBe('sdk.health.health')
  })

  it('sanitizes generated SDK identifiers beyond the first character', () => {
    expect(toIdentifier('@me', 'default')).toBe('me')
    expect(toPascalIdentifier('@me', 'Default')).toBe('Me')
    expect(toIdentifier('constructor', 'default')).toBe('defaultConstructor')
  })
})
