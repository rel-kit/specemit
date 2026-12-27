import type { Client } from '@specemit/sdk-generator-shared/types/client'
import type { ParserOptions } from '@specemit/sdk-generator-shared/types/config'
import { getServiceVersion } from '../common/parser/service'
import type { OpenApi } from '@specemit/sdk-generator-shared/openapi/v3/interfaces/OpenApi'
import { getModels } from './parser/getModels'
import { getUnsupportedOpenApiIssues } from './parser/getModel'
import { getServer } from './parser/getServer'
import { getServices } from './parser/getServices'

/**
 * Parse the OpenAPI specification to a Client model that contains
 * all the models, services and schema's we should output.
 * @param openApi The OpenAPI spec that we have loaded from disk.
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns The `Client` result.
 */
export const parse = (openApi: OpenApi, options: ParserOptions): Client => {
  const version = getServiceVersion(openApi.info.version)
  const server = getServer(openApi)
  const { models, types } = getModels(openApi, options)
  const services = getServices({ openApi, options, types })
  const issues = getUnsupportedOpenApiIssues(openApi)

  return {
    issues,
    models,
    server,
    services,
    types,
    version,
  }
}
