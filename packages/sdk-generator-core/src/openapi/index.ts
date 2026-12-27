import type { Client } from '@specemit/sdk-generator-shared/types/client'
import type { ParserOptions } from '@specemit/sdk-generator-shared/types/config'
import type { OpenApi } from '@specemit/sdk-generator-shared/openapi/common/interfaces/OpenApi'
import { parse as parseV2 } from './v2/index'
import { parse as parseV3 } from './v3/index'

export type {
  Enum,
  Model,
  Operation,
  OperationParameter,
  Service,
} from '@specemit/sdk-generator-shared/openapi/common/interfaces/client'
export type { OpenApi } from '@specemit/sdk-generator-shared/openapi/common/interfaces/OpenApi'

/**
 * Parse the OpenAPI specification to a Client model that contains
 * all the models, services and schema's we should output.
 * @param openApi The OpenAPI spec that we have loaded from disk.
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns The `Client` result.
 */
export function parse(openApi: OpenApi, options: ParserOptions): Client {
  if ('openapi' in openApi) {
    return parseV3(openApi, options)
  }

  if ('swagger' in openApi) {
    return parseV2(openApi, options)
  }

  throw new Error(
    `Unsupported Open API specification: ${JSON.stringify(openApi, null, 2)}`,
  )
}
