/**
 * Picks the documentation example from parsed operations. The README emitter
 * (`oop.ts`) passes the operations it actually emits as resource methods; the
 * docs emitter (`docs/artifacts.ts`) passes every parsed operation. The call
 * text comes from `createOperationExampleComment`, the same renderer that
 * writes each method's `@example`, so the README and the method comments
 * agree on the accessor path and the sample input.
 */
import type { OpenApi, Operation } from '../../openapi/index'
import type { SdkRenderOptions } from '@specemit/sdk-generator-shared/types/config'
import { createOperationExampleComment } from './examples'
import {
  chooseSdkExampleCall,
  exampleCodeLines,
  type SdkExampleCall,
} from './sdkExampleCall'

/**
 * Choose the example call for a generated client.
 * @param openApi - OpenAPI document the sample input values are read from.
 * @param operations - Parsed operations the client exposes, in a stable order.
 * @param config - Naming options the example renderer needs.
 * @returns The shortest `GET` call when there is one, else the shortest call, else the raw-client fallback.
 */
export const chooseOperationExampleCall = (
  openApi: OpenApi,
  operations: readonly Operation[],
  config: Pick<SdkRenderOptions, 'name' | 'output'>,
): SdkExampleCall =>
  chooseSdkExampleCall(
    operations,
    (operation) => ({
      method: operation.method,
      inputs: operation.parameters.length,
    }),
    (operation) =>
      exampleCodeLines(
        createOperationExampleComment({ config, openApi, operation }),
      ),
  )
