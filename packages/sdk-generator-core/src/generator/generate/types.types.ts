import type { Node } from '../compiler/index'
import type { Model, Operation, OperationParameter } from '../../openapi/index'
import type { OperationResponse } from '@specemit/sdk-generator-shared/openapi/common/interfaces/client'
import type { Method } from '@specemit/sdk-generator-shared/openapi/common/interfaces/client'
import type { Client } from '@specemit/sdk-generator-shared/types/client'
import type { SdkRenderOptions } from '@specemit/sdk-generator-shared/types/config'

/**
 * Types props contract used by SDK generation.
 */
export interface TypesProps {
  /**
   * Client retained by the SDK generation contract.
   */
  client: Client

  /**
   * Config retained by the SDK generation contract.
   */
  config: Pick<SdkRenderOptions, 'client' | 'debug' | 'types'>

  /**
   * Model retained by the SDK generation contract.
   */
  model: Model

  /**
   * On node for SDK generation.
   * @param node - Compiler or model node examined at the current traversal position.
   * @returns Completion after the synchronous state change or validation.
   */
  onNode: (node: Node) => void

  /**
   * On remove node retained by the SDK generation contract.
   */
  onRemoveNode?: VoidFunction | undefined
}

/**
 * Generate types mode contract used by SDK generation.
 */
export type GenerateTypesMode = 'all' | 'operations' | 'shared' | 'tree'

/**
 * Method map contract used by SDK generation.
 */
export interface MethodMap {
  /**
   * Operation retained by the SDK generation contract.
   */
  operation?: Pick<Operation, 'method' | 'name' | 'path'>

  /**
   * Req retained by the SDK generation contract.
   */
  req?: OperationParameter[]

  /**
   * Res retained by the SDK generation contract.
   */
  res?: Record<number | string, OperationResponse>
}

/**
 * Path map contract used by SDK generation.
 */
export type PathMap = {
  [method in Method]?: MethodMap
}

/**
 * Paths map contract used by SDK generation.
 */
export type PathsMap = Record<string, PathMap>
