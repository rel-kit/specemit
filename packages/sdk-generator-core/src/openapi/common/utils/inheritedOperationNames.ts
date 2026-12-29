/**
 * The member names every generated resource class inherits from the shared
 * `Resource` base: its methods and also its protected and private members,
 * which a subclass cannot redeclare either. An operation that would get one
 * of these names cannot keep it: `postprocess.ts` seeds its per-service name
 * state with them, so the SDK calls such an operation `getHeaders1`. The MCP
 * target has to predict that name (`derived-operation-names.ts`), because its
 * tools are keyed by SDK method name. Pure data and one pure function.
 */
import { resourceBaseMemberNames } from '@specemit/sdk-generator-shared/generator/generate/resourceBaseMembers'
import { normalizePublicName } from '../../../utils/core/unique'

/**
 * Member names of the generated `Resource` base class, in source spelling.
 * The list itself lives in the shared package (`resourceBaseMembers.ts`),
 * where nested resource properties are checked against the same names.
 */
export const inheritedResourceOperationNames = resourceBaseMemberNames

/** The same names as `normalizePublicName` folds them. */
const normalizedInheritedNames = new Set(
  inheritedResourceOperationNames.map(normalizePublicName),
)

/**
 * Tell whether an operation name is taken by the `Resource` base class.
 * @param name - Operation name before collisions are resolved.
 * @returns True when the name, compared the way the SDK compares public names, is an inherited member.
 */
export const isInheritedOperationName = (name: string): boolean =>
  normalizedInheritedNames.has(normalizePublicName(name))
