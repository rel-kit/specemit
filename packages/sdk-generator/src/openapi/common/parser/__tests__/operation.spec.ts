import { describe, expect, it } from 'vitest'

import type { ParserOptions } from '../../../../types/config'
import { getOperationName, parseResponseStatusCode } from '../operation'

describe('getOperationName', () => {
  const options1 = {
    client: {
      name: 'fetch',
    },
    debug: false,
    services: {
      export: false,
      operationId: true,
      response: 'body',
    },
    types: {
      export: false,
    },
  } as ParserOptions

  const options2 = {
    client: {
      name: 'fetch',
    },
    debug: false,
    services: {
      export: false,
      operationId: false,
      response: 'body',
    },
    types: {
      export: false,
    },
  } as ParserOptions

  it.each([
    {
      expected: 'getAllUsers',
      method: 'GET',
      operationId: 'GetAllUsers',
      options: options1,
      url: '/api/v{api-version}/users',
    },
    {
      expected: 'getApiUsers',
      method: 'GET',
      operationId: undefined,
      options: options1,
      url: '/api/v{api-version}/users',
    },
    {
      expected: 'postApiUsers',
      method: 'POST',
      operationId: undefined,
      options: options1,
      url: '/api/v{api-version}/users',
    },
    {
      expected: 'getAllUsers',
      method: 'GET',
      operationId: 'GetAllUsers',
      options: options1,
      url: '/api/v1/users',
    },
    {
      expected: 'getApiV1Users',
      method: 'GET',
      operationId: undefined,
      options: options1,
      url: '/api/v1/users',
    },
    {
      expected: 'postApiV1Users',
      method: 'POST',
      operationId: undefined,
      options: options1,
      url: '/api/v1/users',
    },
    {
      expected: 'getApiV1UsersById',
      method: 'GET',
      operationId: undefined,
      options: options1,
      url: '/api/v1/users/{id}',
    },
    {
      expected: 'postApiV1UsersById',
      method: 'POST',
      operationId: undefined,
      options: options1,
      url: '/api/v1/users/{id}',
    },
    {
      expected: 'fooBar',
      method: 'GET',
      operationId: 'fooBar',
      options: options1,
      url: '/api/v{api-version}/users',
    },
    {
      expected: 'fooBar',
      method: 'GET',
      operationId: 'FooBar',
      options: options1,
      url: '/api/v{api-version}/users',
    },
    {
      expected: 'fooBar',
      method: 'GET',
      operationId: 'Foo Bar',
      options: options1,
      url: '/api/v{api-version}/users',
    },
    {
      expected: 'fooBar',
      method: 'GET',
      operationId: 'foo bar',
      options: options1,
      url: '/api/v{api-version}/users',
    },
    {
      expected: 'fooBar',
      method: 'GET',
      operationId: 'foo-bar',
      options: options1,
      url: '/api/v{api-version}/users',
    },
    {
      expected: 'fooBar',
      method: 'GET',
      operationId: 'foo_bar',
      options: options1,
      url: '/api/v{api-version}/users',
    },
    {
      expected: 'fooBar',
      method: 'GET',
      operationId: 'foo.bar',
      options: options1,
      url: '/api/v{api-version}/users',
    },
    {
      expected: 'fooBar',
      method: 'GET',
      operationId: '@foo.bar',
      options: options1,
      url: '/api/v{api-version}/users',
    },
    {
      expected: 'fooBar',
      method: 'GET',
      operationId: '$foo.bar',
      options: options1,
      url: '/api/v{api-version}/users',
    },
    {
      expected: 'fooBar',
      method: 'GET',
      operationId: '_foo.bar',
      options: options1,
      url: '/api/v{api-version}/users',
    },
    {
      expected: 'fooBar',
      method: 'GET',
      operationId: '-foo.bar',
      options: options1,
      url: '/api/v{api-version}/users',
    },
    {
      expected: 'fooBar',
      method: 'GET',
      operationId: '123.foo.bar',
      options: options1,
      url: '/api/v{api-version}/users',
    },
    {
      expected: 'getApiV1Users',
      method: 'GET',
      operationId: 'GetAllUsers',
      options: options2,
      url: '/api/v1/users',
    },
    {
      expected: 'getApiUsers',
      method: 'GET',
      operationId: 'fooBar',
      options: options2,
      url: '/api/v{api-version}/users',
    },
    {
      expected: 'loginpartnercb',
      method: 'POST',
      operationId: 'c123b55365ad7b30f1aed011d0021a38',
      options: options1,
      url: '/api/loginpartnercb',
    },
    {
      expected: 'loginUser',
      method: 'POST',
      operationId: 'loginUser',
      options: options1,
      url: '/api/loginpartnercb',
    },
    {
      expected: 'users',
      method: 'GET',
      operationId: 'abcdef1234567890',
      options: options1,
      url: '/api/v{api-version}/users/{userId}',
    },
    {
      expected: 'getApiUsersByUserIdLocationByLocationId',
      method: 'GET',
      operationId: 'fooBar',
      options: options2,
      url: '/api/v{api-version}/users/{userId}/location/{locationId}',
    },
  ])(
    'getOperationName($url, $method, { operationId: $useOperationId }, $operationId) -> $expected',
    ({ url, method, options, operationId, expected }) => {
      expect(getOperationName(url, method, operationId, options)).toBe(expected)
    },
  )
})

describe('parseResponseStatusCode', () => {
  it.each([
    { expected: null, input: '' },
    { expected: 'default', input: 'default' },
    { expected: 200, input: '200' },
    { expected: 300, input: '300' },
    { expected: 400, input: '400' },
    { expected: '4XX', input: '4XX' },
    { expected: null, input: 'abc' },
    { expected: null, input: '-100' },
  ])('parseResponseStatusCode($input) -> $expected', ({ input, expected }) => {
    expect(parseResponseStatusCode(input)).toBe(expected)
  })
})
