import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import ts from 'typescript'
import * as BunRuntime from '@effect/platform-bun/BunRuntime'
import * as Effect from 'effect/Effect'

/** Authored scope omits dependencies, generated SDKs, vendor code and build output. */
const excluded = new Set([
  'node_modules',
  'generated',
  '__generated__',
  'dist',
  '.turbo',
  '.git',
])

/**
 * Enumerate every authored TypeScript source, including ignored and hidden files.
 * @param directory - Owned generator directory.
 * @param files - Accumulator of source paths; order follows the filesystem inventory.
 * @returns Completion after recursively collecting the declared scope.
 */
const collectFiles = (directory: string, files: string[]): void => {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    if (excluded.has(entry.name)) continue
    const filename = path.join(directory, entry.name)
    if (entry.isDirectory()) collectFiles(filename, files)
    else if (filename.endsWith('.ts')) files.push(filename)
  }
}

/**
 * Find the operation signature inside Effect.fn/gen and ordinary function values.
 * @param node - Declaration initializer, callable type or AST member.
 * @returns Its documented parameter signature, or undefined for a noncallable declaration.
 */
const signature = (node?: ts.Node): ts.SignatureDeclaration | undefined => {
  if (!node) return
  if (
    ts.isArrowFunction(node) ||
    ts.isFunctionExpression(node) ||
    ts.isFunctionDeclaration(node) ||
    ts.isMethodDeclaration(node) ||
    ts.isConstructorDeclaration(node) ||
    ts.isMethodSignature(node) ||
    ts.isFunctionTypeNode(node)
  )
    return node
  if (
    ts.isCallExpression(node) &&
    /Effect\.fn/.test(node.expression.getText())
  ) {
    for (const argument of node.arguments) {
      const nested = signature(argument)
      if (nested) return nested
    }
  }
  if (ts.isParenthesizedExpression(node) || ts.isAsExpression(node))
    return signature(node.expression)
}

/**
 * Check attached TSDoc contracts without evaluating or importing authored modules.
 * @param filename - Source file read completely through EOF.
 * @returns Declaration count and missing attached summaries or callable tags.
 */
const auditFile = (filename: string) => {
  const text = readFileSync(filename, 'utf8')
  const source = ts.createSourceFile(
    filename,
    text,
    ts.ScriptTarget.Latest,
    true,
  )
  const missing: string[] = []
  const seen = new Set<number>()

  /**
   * Validate one declaration or its enclosing variable statement.
   * @param node - Named declaration included in the authored documentation policy.
   * @returns Completion after adding any missing contract tags to the local result.
   */
  const check = (node: ts.Node): void => {
    const owner = ts.isVariableDeclaration(node) ? node.parent.parent : node
    const start = owner.getStart(source)
    if (seen.has(start)) return
    seen.add(start)
    const docs = ts.getJSDocCommentsAndTags(owner).filter(ts.isJSDoc)
    const doc = docs.at(-1)
    const comment = doc ? text.slice(doc.pos, doc.end) : ''
    const location = `${filename}:${source.getLineAndCharacterOfPosition(start).line + 1}`
    if (!comment) {
      missing.push(`${location}: missing attached summary`)
      return
    }
    const callable = signature(
      ts.isVariableDeclaration(node) || ts.isPropertyAssignment(node)
        ? node.initializer
        : ts.isPropertySignature(node)
          ? node.type
          : ts.isPropertyDeclaration(node)
            ? node.initializer
            : ts.isTypeAliasDeclaration(node)
              ? node.type
              : node,
    )
    if (callable && !/@inheritDoc\b/.test(comment)) {
      for (const parameter of callable.parameters) {
        const name = ts.isIdentifier(parameter.name)
          ? parameter.name.text
          : 'options'
        if (!new RegExp(`@param\\s+${name}\\b`).test(comment))
          missing.push(`${location}: missing @param ${name}`)
      }
      if (!/@returns\b/.test(comment))
        missing.push(`${location}: missing @returns`)
      for (const parameter of callable.typeParameters ?? []) {
        if (
          !new RegExp(`@typeParam\\s+${parameter.name.text}\\b`).test(comment)
        )
          missing.push(`${location}: missing @typeParam ${parameter.name.text}`)
      }
    }
  }

  /**
   * Traverse named functions, classes, methods, contracts and meaningful constants.
   * @param node - Current AST node; anonymous collection callbacks remain with their owner.
   * @returns Completion after visiting this node and every child.
   */
  const visit = (node: ts.Node): void => {
    if (
      ts.isFunctionDeclaration(node) ||
      ts.isClassDeclaration(node) ||
      ts.isTypeAliasDeclaration(node) ||
      ts.isInterfaceDeclaration(node) ||
      ts.isMethodDeclaration(node) ||
      ts.isConstructorDeclaration(node) ||
      ts.isMethodSignature(node) ||
      ts.isPropertySignature(node) ||
      ts.isPropertyDeclaration(node) ||
      ts.isGetAccessorDeclaration(node) ||
      ts.isSetAccessorDeclaration(node)
    )
      check(node)
    else if (
      ts.isVariableDeclaration(node) &&
      ts.isIdentifier(node.name) &&
      (signature(node.initializer) ||
        ts.isSourceFile(node.parent.parent.parent))
    )
      check(node)
    else if (
      ts.isPropertyAssignment(node) &&
      (ts.isArrowFunction(node.initializer) ||
        ts.isFunctionExpression(node.initializer) ||
        /Effect\.fn/.test(node.initializer.getText(source).slice(0, 100)))
    )
      check(node)
    ts.forEachChild(node, visit)
  }
  visit(source)
  return { declarations: seen.size, missing }
}

/**
 * Run the documentation gate at an executable Effect boundary.
 * @returns Lazy completion with coverage counts, or a failure listing missing contracts.
 */
const main = Effect.gen(function* () {
  const files = yield* Effect.try(() => {
    const files: string[] = []
    for (const owner of readdirSync('packages'))
      if (owner.startsWith('sdk-generator'))
        collectFiles(`packages/${owner}`, files)
    files.push(
      'apps/docs/next.config.ts',
      'scripts/verify-artifact-dependencies.ts',
      'scripts/audit-generator-documentation.ts',
      'scripts/verify-postman-project.ts',
    )
    return files
  })
  const results = yield* Effect.forEach(files, (filename) =>
    Effect.try(() => auditFile(filename)),
  )
  const missing = results.flatMap((result) => result.missing)
  if (missing.length)
    return yield* Effect.fail(
      new Error(
        JSON.stringify({
          missing: missing.length,
          samples: missing.slice(0, 30),
        }),
      ),
    )
  yield* Effect.logInfo('Generator TSDoc declaration coverage passed', {
    files: files.length,
    declarations: results.reduce((sum, result) => sum + result.declarations, 0),
  })
})

BunRuntime.runMain(main)
