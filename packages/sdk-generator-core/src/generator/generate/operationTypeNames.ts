/**
 * Owns the public type names of SDK operations: `<Operation>Input` and
 * `<Operation>Response`. Resource type files declare them, resource classes,
 * the entrypoint barrel and `types/tree.ts` import them, and export validation
 * checks them; all of them call `operationTypeNames`, so one operation has one
 * spelling everywhere.
 *
 * Names are allocated once per parsed client, for every operation in service
 * order. A name that is already a schema type, a fixed barrel export or the
 * name of an earlier operation gets the next free numeric suffix (`Name2`,
 * `Name3`). An operation without a collision keeps the unsuffixed name, so
 * contracts that generated before keep their public names. The module is pure
 * apart from a per-client cache held in a `WeakMap`.
 */
import { toPascalIdentifier } from '@specemit/sdk-generator-shared/generator/generate/oopUtils'
import type { Client } from '@specemit/sdk-generator-shared/types/client'
import { operationResponseTypeName } from './services'
import type {
  NamedOperation,
  OperationTypeNameRegistry,
  OperationTypeNames,
} from './operationTypeNames.types'
export type { OperationTypeNames } from './operationTypeNames.types'

/**
 * Type names the entrypoint re-exports from `client.ts` that an operation name
 * could also produce (an operation named `fetch` would yield `FetchInput`).
 */
const fixedBarrelTypeNames = ['FetchInput'] as const

/** One registry per parsed client; dropped together with the client. */
const registries = new WeakMap<Client, OperationTypeNameRegistry>()

/**
 * Identity of an operation in the registry.
 * @param operation - Operation whose method and path identify it in the contract.
 * @returns `METHOD path`, the key `operationTypeMeta` also uses.
 */
const operationKey = (operation: NamedOperation): string =>
  `${operation.method} ${operation.path}`

/**
 * Take the first free spelling of a name.
 * @param base - Preferred name.
 * @param taken - Names in use; the result is added to it.
 * @returns `base`, or `base` with the lowest numeric suffix from 2 that is free.
 */
const allocate = (base: string, taken: Set<string>): string => {
  let name = base
  for (let suffix = 2; taken.has(name); suffix += 1) {
    name = `${base}${suffix}`
  }
  taken.add(name)
  return name
}

/**
 * Allocate both names of one operation.
 * @param registry - Allocation state of the operation's client; updated in place.
 * @param operation - Operation to name.
 * @returns The operation's names, also stored in the registry.
 */
const allocateOperation = (
  registry: OperationTypeNameRegistry,
  operation: NamedOperation,
): OperationTypeNames => {
  const names: OperationTypeNames = {
    input: allocate(
      `${toPascalIdentifier(operation.name, 'Operation')}Input`,
      registry.taken,
    ),
    response: allocate(
      operationResponseTypeName(operation.name),
      registry.taken,
    ),
  }
  registry.byOperation.set(operationKey(operation), names)
  return names
}

/**
 * Build the registry of a client and name every parsed operation.
 * @param client - Parsed client; its schema type names are reserved first.
 * @returns The registry, with operations allocated in service order.
 */
const createRegistry = (client: Client): OperationTypeNameRegistry => {
  const registry: OperationTypeNameRegistry = {
    byOperation: new Map(),
    taken: new Set(fixedBarrelTypeNames),
  }
  for (const model of client.models) {
    registry.taken.add(model.meta?.name ?? model.name)
  }
  for (const service of client.services) {
    for (const operation of service.operations) {
      if (!registry.byOperation.has(operationKey(operation))) {
        allocateOperation(registry, operation)
      }
    }
  }
  return registry
}

/**
 * Resolve the public type names of an operation.
 * @param client - Parsed client that owns the operation and the schema types.
 * @param operation - Operation to name, identified by its method and path.
 * @returns The same names on every call for this client and operation.
 * @remarks An operation that is not part of `client.services` is allocated on
 * first use, after every parsed operation.
 */
export const operationTypeNames = (
  client: Client,
  operation: NamedOperation,
): OperationTypeNames => {
  let registry = registries.get(client)
  if (!registry) {
    registry = createRegistry(client)
    registries.set(client, registry)
  }
  return (
    registry.byOperation.get(operationKey(operation)) ??
    allocateOperation(registry, operation)
  )
}
