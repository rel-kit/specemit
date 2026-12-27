import { describe, expect, it, vi } from 'vitest'

import { TypeScriptFile } from '../../compiler'
import type { Operation } from '../../../openapi'
import { createTestConfig } from './mocks'
import { generateServices } from '../services'

describe('generateServices', () => {
  it('renders deterministic source text', async () => {
    const config = createTestConfig({
      client: {
        name: 'fetch',
      },
      configFile: '',
      debug: false,
      dryRun: false,
      exportCore: true,
      input: '',
      output: {
        path: '',
      },
      plugins: [],
      schemas: {},
      services: {
        asClass: true,
      },
      types: {},
      useOptions: false,
    })

    const client: Parameters<typeof generateServices>[0]['client'] = {
      models: [],
      server: 'http://localhost:8080',
      services: [
        {
          $refs: [],
          imports: [],
          name: 'User',
          operations: [
            {
              $refs: [],
              deprecated: false,
              description: null,
              id: null,
              imports: [],
              method: 'GET',
              name: '',
              parameters: [],
              parametersBody: null,
              parametersCookie: [],
              parametersForm: [],
              parametersHeader: [],
              parametersPath: [],
              parametersQuery: [],
              path: '/api/v1/foo',
              responseHeader: null,
              responses: [],
              service: '',
              summary: null,
            },
          ],
        },
      ],
      types: {},
      version: 'v1',
    }

    const file = new TypeScriptFile({
      dir: '/',
      name: 'services.ts',
    })
    const files = {
      services: file,
    }

    await generateServices({ client, config, files })

    expect(file.getName()).toBe('services.gen.ts')
    expect(file.toString()).toContain('export class UserService')
  })

  it('renders path parameters inline in legacy service URLs', async () => {
    const config = createTestConfig({
      client: {
        name: 'fetch',
      },
      configFile: '',
      debug: false,
      dryRun: false,
      exportCore: true,
      input: '',
      output: {
        path: '',
      },
      plugins: [],
      schemas: {},
      services: {
        asClass: true,
      },
      types: {},
      useOptions: false,
    })

    const userIdParameter: Operation['parameters'][number] = {
      $refs: [],
      base: 'string',
      deprecated: false,
      description: null,
      enum: [],
      enums: [],
      export: 'interface',
      imports: [],
      in: 'path',
      isDefinition: false,
      isNullable: false,
      isReadOnly: false,
      isRequired: true,
      link: null,
      mediaType: null,
      name: 'userId',
      prop: 'userId',
      properties: [],
      template: null,
      type: 'string',
    }
    const bodyParameter: Operation['parameters'][number] = {
      ...userIdParameter,
      in: 'body',
      mediaType: 'application/json',
      name: 'requestBody',
      prop: 'requestBody',
    }

    const client: Parameters<typeof generateServices>[0]['client'] = {
      models: [],
      server: 'http://localhost:8080',
      services: [
        {
          $refs: [],
          imports: [],
          name: 'User',
          operations: [
            {
              $refs: [],
              deprecated: false,
              description: null,
              id: 'getUser',
              imports: [],
              method: 'GET',
              name: 'getUser',
              parameters: [userIdParameter, bodyParameter],
              parametersBody: bodyParameter,
              parametersCookie: [],
              parametersForm: [],
              parametersHeader: [],
              parametersPath: [userIdParameter],
              parametersQuery: [],
              path: '/users/{userId}',
              responseHeader: null,
              responses: [
                {
                  ...bodyParameter,
                  code: 400,
                  description: 'Bad request',
                  in: 'response',
                  mediaType: 'application/json',
                  responseTypes: ['error'],
                },
              ],
              service: 'User',
              summary: null,
            },
          ],
        },
      ],
      types: {},
      version: 'v1',
    }

    const file = new TypeScriptFile({
      dir: '/',
      name: 'services.ts',
    })
    const files = {
      services: file,
    }

    await generateServices({ client, config, files })

    const source = file.toString()

    expect(source).toContain(
      'url: `/users/${(OpenAPI.ENCODE_PATH ?? encodeURIComponent)(String(userId))}`',
    )
    expect(source).not.toContain('path: {')
    expect(source).not.toContain('security:')
    expect(source).not.toContain('mediaType:')
    expect(source).not.toContain('errors:')
  })

  it('encodes local path parameters and safely reads non-identifier option keys', async () => {
    const config = createTestConfig({
      client: {
        name: 'fetch',
      },
      configFile: '',
      debug: false,
      dryRun: false,
      exportCore: true,
      input: '',
      output: {
        path: '',
      },
      plugins: [],
      schemas: {},
      services: {
        asClass: false,
      },
      types: {},
      useOptions: true,
    })

    const userIdParameter: Operation['parameters'][number] = {
      $refs: [],
      base: 'string',
      deprecated: false,
      description: null,
      enum: [],
      enums: [],
      export: 'interface',
      imports: [],
      in: 'path',
      isDefinition: false,
      isNullable: false,
      isReadOnly: false,
      isRequired: true,
      link: null,
      mediaType: null,
      name: 'user-id',
      prop: 'user-id',
      properties: [],
      template: null,
      type: 'string',
    }

    const client: Parameters<typeof generateServices>[0]['client'] = {
      models: [],
      server: 'http://localhost:8080',
      services: [
        {
          $refs: [],
          imports: [],
          name: 'User',
          operations: [
            {
              $refs: [],
              deprecated: false,
              description: null,
              id: 'getUser',
              imports: [],
              method: 'GET',
              name: 'getUser',
              parameters: [userIdParameter],
              parametersBody: null,
              parametersCookie: [],
              parametersForm: [],
              parametersHeader: [],
              parametersPath: [userIdParameter],
              parametersQuery: [],
              path: '/users/{user-id}/files/{user-id}',
              responseHeader: null,
              responses: [],
              service: 'User',
              summary: null,
            },
          ],
        },
      ],
      types: {},
      version: 'v1',
    }

    const file = new TypeScriptFile({
      dir: '/',
      name: 'services.ts',
    })
    const files = {
      services: file,
    }

    await generateServices({ client, config, files })

    const source = file.toString()

    expect(source).toContain(
      "url: `/users/${(OpenAPI.ENCODE_PATH ?? encodeURIComponent)(String(data['user-id']))}/files/${(OpenAPI.ENCODE_PATH ?? encodeURIComponent)(String(data['user-id']))}`",
    )
    expect(source).not.toContain('String(data.user-id)')
  })

  it('uses custom OpenAPI path encoder in named legacy service URLs', async () => {
    const config = createTestConfig({
      client: {
        name: 'fetch',
      },
      configFile: '',
      debug: false,
      dryRun: false,
      exportCore: true,
      input: '',
      name: 'TestClient',
      output: {
        path: '',
      },
      plugins: [],
      schemas: {},
      services: {
        asClass: true,
      },
      types: {},
      useOptions: false,
    })

    const userIdParameter: Operation['parameters'][number] = {
      $refs: [],
      base: 'string',
      deprecated: false,
      description: null,
      enum: [],
      enums: [],
      export: 'interface',
      imports: [],
      in: 'path',
      isDefinition: false,
      isNullable: false,
      isReadOnly: false,
      isRequired: true,
      link: null,
      mediaType: null,
      name: 'userId',
      prop: 'userId',
      properties: [],
      template: null,
      type: 'string',
    }

    const client: Parameters<typeof generateServices>[0]['client'] = {
      models: [],
      server: 'http://localhost:8080',
      services: [
        {
          $refs: [],
          imports: [],
          name: 'User',
          operations: [
            {
              $refs: [],
              deprecated: false,
              description: null,
              id: 'getUser',
              imports: [],
              method: 'GET',
              name: 'getUser',
              parameters: [userIdParameter],
              parametersBody: null,
              parametersCookie: [],
              parametersForm: [],
              parametersHeader: [],
              parametersPath: [userIdParameter],
              parametersQuery: [],
              path: '/users/{userId}',
              responseHeader: null,
              responses: [],
              service: 'User',
              summary: null,
            },
          ],
        },
      ],
      types: {},
      version: 'v1',
    }

    const file = new TypeScriptFile({
      dir: '/',
      name: 'services.ts',
    })
    const files = {
      services: file,
    }

    await generateServices({ client, config, files })

    const source = file.toString()

    expect(source).toContain(
      'url: `/users/${(this.httpRequest.config.ENCODE_PATH ?? encodeURIComponent)(String(userId))}`',
    )
  })
})

describe('methodNameBuilder', () => {
  // If the generated text has the expected method, tests are considered pass.

  const operation: Operation = {
    $refs: [],
    deprecated: false,
    description: null,
    id: 'User_get',
    imports: [],
    method: 'GET',
    name: 'userGet',
    parameters: [],
    parametersBody: null,
    parametersCookie: [],
    parametersForm: [],
    parametersHeader: [],
    parametersPath: [],
    parametersQuery: [],
    path: '/users',
    responseHeader: null,
    responses: [],
    service: 'User',
    summary: null,
  }

  const client: Parameters<typeof generateServices>[0]['client'] = {
    models: [],
    server: 'http://localhost:8080',
    services: [
      {
        $refs: [],
        imports: [],
        name: 'User',
        operations: [operation],
      },
    ],
    types: {},
    version: 'v1',
  }

  it('use default name', async () => {
    const config = createTestConfig({
      client: {
        name: 'fetch',
      },
      configFile: '',
      debug: false,
      dryRun: false,
      exportCore: true,
      input: '',
      output: {
        path: '',
      },
      plugins: [],
      schemas: {},
      services: {
        asClass: true,
      },
      types: {},
      useOptions: false,
    })

    const file = new TypeScriptFile({
      dir: '/',
      name: 'services.ts',
    })
    const files = {
      services: file,
    }

    await generateServices({ client, config, files })

    const source = file.toString()

    expect(source).toContain('public static userGet()')
  })

  it('use methodNameBuilder when asClass is true', async () => {
    const methodNameBuilder = vi.fn().mockReturnValue('customName')

    const config = createTestConfig({
      client: {
        name: 'fetch',
      },
      configFile: '',
      debug: false,
      dryRun: false,
      exportCore: true,
      input: '',
      output: {
        path: '',
      },
      plugins: [],
      schemas: {},
      services: {
        asClass: true,
        methodNameBuilder,
      },
      types: {},
      useOptions: false,
    })

    const file = new TypeScriptFile({
      dir: '/',
      name: 'services.ts',
    })
    const files = {
      services: file,
    }

    await generateServices({ client, config, files })

    const source = file.toString()

    expect(source).toContain('public static customName()')

    expect(methodNameBuilder).toHaveBeenCalledWith(operation)
  })

  it('use methodNameBuilder when asClass is false', async () => {
    const methodNameBuilder = vi.fn().mockReturnValue('customName')

    const config = createTestConfig({
      client: {
        name: 'fetch',
      },
      configFile: '',
      debug: false,
      dryRun: false,
      exportCore: true,
      input: '',
      output: {
        path: '',
      },
      plugins: [],
      schemas: {},
      services: {
        asClass: false,
        methodNameBuilder,
      },
      types: {},
      useOptions: false,
    })

    const file = new TypeScriptFile({
      dir: '/',
      name: 'services.ts',
    })
    const files = {
      services: file,
    }

    await generateServices({ client, config, files })

    const source = file.toString()

    expect(source).toContain('export const customName')

    expect(methodNameBuilder).toHaveBeenCalledWith(operation)
  })
})
