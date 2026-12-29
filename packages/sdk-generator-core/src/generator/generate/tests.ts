import type { OpenApi } from '../../openapi/index'
import type { Client } from '@specemit/sdk-generator-shared/types/client'
import type {
  OutputLanguage,
  SdkRenderOptions,
} from '@specemit/sdk-generator-shared/types/config'
import { slugifyDocsSegment } from '@specemit/sdk-generator-shared/generator/generate/docs/markdown'
import type { GeneratedSdkArtifactInput } from './artifacts'
import { getSdkMethodPath } from '@specemit/sdk-generator-shared/generator/generate/oopUtils'
import { untaggedServiceName } from '@specemit/sdk-generator-shared/generator/generate/sdkGrouping.constants'

/**
 * Operation methods used by regression verification.
 */
const operationMethods = new Set([
  'delete',
  'get',
  'head',
  'options',
  'patch',
  'post',
  'put',
  'trace',
])

/**
 * Test object under the regression verification contract.
 * @param value - Value examined or transformed by the declared operation.
 * @returns True when the documented predicate holds; false otherwise.
 */
const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null

/**
 * Operation tags for regression verification.
 * @param openApi - OpenAPI document used to resolve models, references and operation semantics.
 * @returns The `Map<string, string>` result.
 */
const operationTags = (openApi: OpenApi): Map<string, string> => {
  const tags = new Map<string, string>()
  const paths = (isObject(openApi.paths) ? openApi.paths : {}) as Record<
    string,
    Record<string, unknown>
  >

  Object.entries(paths).forEach(([operationPath, pathItem]) => {
    Object.entries(pathItem).forEach(([method, value]) => {
      if (!operationMethods.has(method.toLowerCase()) || !isObject(value)) {
        return
      }

      const operation = value as {
        /**
         * Choose source operationId naming when enabled, retaining collision resolution.
         */
        operationId?: string

        /**
         * Tags retained by the regression verification contract.
         */
        tags?: string[]
      }
      const key = `${method.toUpperCase()} ${operationPath}`
      tags.set(key, operation.tags?.[0] ?? untaggedServiceName)
    })
  })

  return tags
}

/**
 * Import path for regression verification.
 * @param outputLanguage - TypeScript or JavaScript emission target.
 * @returns The `string` result.
 */
const importPath = (outputLanguage: OutputLanguage): string =>
  outputLanguage === 'javascript' ? '../index.js' : '../index'

/**
 * Build generated test artifacts while retaining the regression verification conventions.
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns The `GeneratedSdkArtifactInput[]` result.
 */
export const createGeneratedTestArtifacts = ({
  client,
  clientName = 'fetch',
  openApi,
  outputLanguage,
}: {
  /**
   * Client retained by the regression verification contract.
   */
  client: Client

  /** Transport determines capability setup for optional executable examples. */
  clientName?: SdkRenderOptions['client']['name']

  /**
   * Open api retained by the regression verification contract.
   */
  openApi: OpenApi

  /**
   * Emitted implementation language; JavaScript retains companion type declarations.
   */
  outputLanguage: OutputLanguage
}): GeneratedSdkArtifactInput[] => {
  const tags = operationTags(openApi)
  const operationsByTag = new Map<
    string,
    {
      /**
       * Method path retained by the regression verification contract.
       */
      methodPath: string

      /**
       * Name retained by the regression verification contract.
       */
      name: string
    }[]
  >()

  client.services
    .flatMap((service) => service.operations)
    .forEach((operation) => {
      const tag =
        tags.get(`${operation.method} ${operation.path}`) ?? operation.service
      operationsByTag.set(tag, [
        ...(operationsByTag.get(tag) ?? []),
        {
          methodPath: getSdkMethodPath(operation).replace(/^sdk\./, 'sdk.'),
          name: operation.name,
        },
      ])
    })

  return [...operationsByTag.entries()]
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([tag, operations]) => {
      const extension = outputLanguage === 'javascript' ? 'js' : 'ts'
      const lines = [
        'import { describe, expect, it } from "bun:test";',
        ...(clientName === 'angular'
          ? [
              'import "@angular/compiler";',
              'import { HttpClient } from "@angular/common/http";',
              'import { EMPTY } from "rxjs";',
            ]
          : []),
        '',
        `import Sdk from "${importPath(outputLanguage)}";`,
        '',
        `describe("${tag} SDK examples", () => {`,
        ...operations.flatMap((operation) => [
          `  it("exposes ${operation.name}", () => {`,
          clientName === 'angular'
            ? '    const sdk = new Sdk({ httpClient: new HttpClient({ handle: () => EMPTY }) });'
            : '    const sdk = new Sdk();',
          `    expect(${operation.methodPath}).toBeTypeOf("function");`,
          '  });',
          '',
        ]),
        '});',
        '',
      ]

      return {
        content: lines.join('\n'),
        kind: 'test' as const,
        path: `tests/${slugifyDocsSegment(tag)}.test.${extension}`,
      }
    })
}
