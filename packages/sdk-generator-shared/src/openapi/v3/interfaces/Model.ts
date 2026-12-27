import type { Client } from '../../../types/client'
import type { ParserOptions } from '../../../types/config'
import type { Model, ModelMeta } from '../../common/interfaces/client'
import type { OpenApi } from './OpenApi'
import type { OpenApiSchema } from './OpenApiSchema'

/**
 * Get model fn contract used by portable generator contracts.
 * @param args - Arguments forwarded in their declared order.
 * @returns The `Model` result.
 */

export type GetModelFn = (
  args: Pick<Client, 'types'> & {
    /**
     * Definition retained by the portable generator contract.
     */
    definition: OpenApiSchema

    /**
     * Pass through initial model values
     */
    initialValues?: Partial<Model>

    /**
     * Is definition retained by the portable generator contract.
     */
    isDefinition?: boolean

    /**
     * Meta retained by the portable generator contract.
     */
    meta?: ModelMeta

    /**
     * Open api retained by the portable generator contract.
     */
    openApi: OpenApi

    /**
     * Options retained by the portable generator contract.
     */
    options: ParserOptions

    /**
     * Parent definition retained by the portable generator contract.
     */
    parentDefinition?: OpenApiSchema | null
  },
) => Model
