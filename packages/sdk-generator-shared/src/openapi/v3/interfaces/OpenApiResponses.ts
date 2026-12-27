import type { OpenApiReference } from './OpenApiReference'
import type { OpenApiResponse } from './OpenApiResponse'

/**
 * {@link} https://github.com/OAI/OpenAPI-Specification/blob/master/versions/3.1.0.md#responses-object
 */
interface Response {
  [httpcode: string]: OpenApiResponse
}

/**
 * Open api responses contract used by portable generator contracts.
 */
export type OpenApiResponses = OpenApiReference &
  Response & {
    /**
     * Default retained by the portable generator contract.
     */
    default: OpenApiResponse
  }
