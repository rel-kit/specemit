import type { OpenApi as OpenApiV2 } from '../../v2/interfaces/OpenApi'
import type { OpenApi as OpenApiV3 } from '../../v3/interfaces/OpenApi'

/**
 * Open api contract used by portable generator contracts.
 */
export type OpenApi = OpenApiV2 | OpenApiV3
