/**
 * The method names every generated resource class inherits from the shared
 * `Resource` base. An operation that would get one of these names cannot
 * keep it: `postprocess.ts` seeds its per-service name state with them, so
 * the SDK calls such an operation `getHeaders1`. The MCP target has to
 * predict that name (`derived-operation-names.ts`), because its tools are
 * keyed by SDK method name. Pure data and one pure function.
 */
import { normalizePublicName } from '../../../utils/core/unique'

/** Method names of the generated `Resource` base class, in source spelling. */
export const inheritedResourceOperationNames = [
  'clearToken',
  'delete',
  'disableLogs',
  'enableLogs',
  'fetch',
  'get',
  'getAxiosOptions',
  'getConfig',
  'getHeaders',
  'getToken',
  'head',
  'interceptors',
  'logger',
  'options',
  'patch',
  'post',
  'put',
  'setAxiosOptions',
  'setConfig',
  'setHeaders',
  'setToken',
  'trace',
]

/** The same names as `normalizePublicName` folds them. */
const normalizedInheritedNames = new Set(
  inheritedResourceOperationNames.map(normalizePublicName),
)

/**
 * Tell whether an operation name is taken by the `Resource` base class.
 * @param name - Operation name before collisions are resolved.
 * @returns True when the name, compared the way the SDK compares public names, is an inherited method.
 */
export const isInheritedOperationName = (name: string): boolean =>
  normalizedInheritedNames.has(normalizePublicName(name))
