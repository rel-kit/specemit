/**
 * Tells whether the tools of one resource can use the public SDK's class
 * instead of their own. The MCP generator projects operations before it
 * generates its SDK (credentials leave the inputs, uploads become base64), so a
 * resource may or may not equal the public one. Each operation is compared by
 * its source: the method, its input and output schemas and every declaration
 * those use. Order, comments and operations that are not tools do not count.
 * Both sides come from this generator, unformatted, so equal source means equal
 * behavior. Pure and synchronous.
 */
import ts from 'typescript'
import type { Declarations, SdkFiles } from './sdk-comparison.types'
import type { McpSdkDomain } from './sdk.types'

/**
 * List the named declarations of a statement.
 * @param statement - Top-level statement of a generated file.
 * @returns Name and node of each variable, class, type or function; empty for imports and exports.
 */
const namedNodes = (
  statement: ts.Statement,
): ReadonlyArray<readonly [string, ts.Node]> => {
  if (ts.isVariableStatement(statement))
    return statement.declarationList.declarations.map(
      (declaration) => [declaration.name.getText(), declaration] as const,
    )
  const named =
    ts.isClassDeclaration(statement) ||
    ts.isFunctionDeclaration(statement) ||
    ts.isTypeAliasDeclaration(statement) ||
    ts.isInterfaceDeclaration(statement)
  return named && statement.name ? [[statement.name.text, statement]] : []
}

/**
 * Read the declarations the operations of a resource can use.
 * @param files - Generated SDK files.
 * @param resourceFile - Resource path without extension.
 * @returns Declarations of the resource, its schemas and the shared schemas; empty when the SDK has no such resource.
 */
const declarationsOf = (files: SdkFiles, resourceFile: string): Declarations =>
  new Map(
    [`${resourceFile}.ts`, `${resourceFile}.schemas.ts`, 'shared.schemas.ts']
      .flatMap((path) => [
        ...ts.createSourceFile(
          path,
          files.get(path) ?? '',
          ts.ScriptTarget.Latest,
          true,
        ).statements,
      ])
      .flatMap(namedNodes),
  )

/**
 * Find the nodes that define one operation.
 * @param declarations - Declarations of the resource.
 * @param domain - Resource class and schema registry names.
 * @param name - Method name.
 * @returns The method with its overloads and the registry entry; empty when either is missing.
 */
const operationNodes = (
  declarations: Declarations,
  domain: McpSdkDomain,
  name: string,
): readonly ts.Node[] => {
  const resource = declarations.get(domain.resourceClass)
  const registry = declarations.get(domain.schemaRegistry)
  if (!resource || !ts.isClassDeclaration(resource) || !registry) return []
  const methods = resource.members.filter(
    (member) => member.name?.getText() === name,
  )
  const entries: ts.Node[] = []
  /**
   * Collect the operation's entry from the registry's own object.
   * @param node - Registry declaration or a wrapper around its object, such as `as const`.
   * @returns Nothing; the entry is added to `entries`.
   */
  const visit = (node: ts.Node): void => {
    if (ts.isObjectLiteralExpression(node))
      entries.push(
        ...node.properties.filter(
          (property) =>
            property.name &&
            (ts.isIdentifier(property.name) ||
              ts.isStringLiteral(property.name)) &&
            property.name.text === name,
        ),
      )
    else ts.forEachChild(node, visit)
  }
  visit(registry)
  return methods.length && entries.length ? [...methods, ...entries] : []
}

/**
 * Describe one operation by the source that decides its behavior.
 * @param files - Generated SDK files.
 * @param domain - Resource the operation belongs to.
 * @param name - Method name.
 * @returns Sorted source texts of the operation and the declarations it uses, joined; empty when the resource lacks the operation.
 */
const operationSource = (
  files: SdkFiles,
  domain: McpSdkDomain,
  name: string,
): string => {
  const declarations = declarationsOf(files, domain.resourceFile)
  const own = new Set([domain.resourceClass, domain.schemaRegistry])
  const seen = new Set(operationNodes(declarations, domain, name))
  /**
   * Add the declarations a node names, and theirs in turn.
   * @param node - Node of the operation or of a declaration it uses.
   * @returns Nothing; the declarations are added to `seen`.
   */
  const follow = (node: ts.Node): void => {
    const used =
      ts.isIdentifier(node) && !own.has(node.text)
        ? declarations.get(node.text)
        : undefined
    if (used && !seen.has(used)) {
      seen.add(used)
      follow(used)
    }
    ts.forEachChild(node, follow)
  }
  for (const node of [...seen]) follow(node)
  return [...seen]
    .map((node) => node.getText())
    .sort()
    .join('\n')
}

/**
 * Compare the operations of one resource in two SDKs.
 * @param domain - Resource of the projected SDK with the operations that are tools.
 * @param projected - Files of the projected SDK.
 * @param published - Files of the public SDK.
 * @returns True when the public SDK has every operation with the same method, request and schemas.
 */
export const sameOperations = (
  domain: McpSdkDomain,
  projected: SdkFiles,
  published: SdkFiles,
): boolean =>
  domain.operations.every(({ name }) => {
    const source = operationSource(published, domain, name)
    return source !== '' && source === operationSource(projected, domain, name)
  })
