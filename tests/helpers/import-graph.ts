import { readdir, readFile } from 'node:fs/promises'
import { join, relative } from 'node:path'
import ts from 'typescript'

export type ModuleImport = {
  filePath: string
  moduleSpecifier: string
}

export type ImportViolation = ModuleImport & {
  rule: string
}

type ImportRule = {
  description: string
  pattern: RegExp
}

const ignoredDirectories = new Set([
  '.git',
  '.next',
  'build',
  'coverage',
  'dist',
  'node_modules',
])

const typeScriptExtensions = ['.ts', '.tsx', '.mts', '.cts']

const isTypeScriptFile = (path: string): boolean =>
  typeScriptExtensions.some((extension) => path.endsWith(extension))

const findTypeScriptFiles = async (root: string): Promise<string[]> => {
  const entries = await readdir(root, { withFileTypes: true })
  const nested = await Promise.all(
    entries.map(async (entry) => {
      const path = join(root, entry.name)

      if (entry.isDirectory()) {
        return ignoredDirectories.has(entry.name)
          ? []
          : findTypeScriptFiles(path)
      }

      return entry.isFile() && isTypeScriptFile(path) ? [path] : []
    }),
  )

  return nested.flat()
}

const moduleSpecifierFromExpression = (
  expression: ts.Expression,
): string | undefined =>
  ts.isStringLiteralLike(expression) ? expression.text : undefined

const collectModuleSpecifiers = (sourceFile: ts.SourceFile): string[] => {
  const specifiers: string[] = []

  const visit = (node: ts.Node): void => {
    if (ts.isImportDeclaration(node)) {
      const moduleSpecifier = moduleSpecifierFromExpression(
        node.moduleSpecifier,
      )

      if (moduleSpecifier) {
        specifiers.push(moduleSpecifier)
      }
    }

    if (ts.isExportDeclaration(node) && node.moduleSpecifier) {
      const moduleSpecifier = moduleSpecifierFromExpression(
        node.moduleSpecifier,
      )

      if (moduleSpecifier) {
        specifiers.push(moduleSpecifier)
      }
    }

    if (
      ts.isCallExpression(node) &&
      node.expression.kind === ts.SyntaxKind.ImportKeyword &&
      node.arguments.length === 1
    ) {
      const [argument] = node.arguments
      const moduleSpecifier = argument
        ? moduleSpecifierFromExpression(argument)
        : undefined

      if (moduleSpecifier) {
        specifiers.push(moduleSpecifier)
      }
    }

    ts.forEachChild(node, visit)
  }

  visit(sourceFile)
  return specifiers
}

const readModuleImports = async (
  filePath: string,
): Promise<ModuleImport[]> => {
  const source = await readFile(filePath, 'utf8')
  const sourceFile = ts.createSourceFile(
    filePath,
    source,
    ts.ScriptTarget.Latest,
    true,
  )

  return collectModuleSpecifiers(sourceFile).map((moduleSpecifier) => ({
    filePath,
    moduleSpecifier,
  }))
}

export const scanTypeScriptImports = async (
  root: string,
): Promise<ModuleImport[]> => {
  const files = await findTypeScriptFiles(root)
  const imports = await Promise.all(files.map(readModuleImports))
  return imports.flat()
}

export const findImportViolations = async (
  root: string,
  rules: ImportRule[],
): Promise<ImportViolation[]> => {
  const imports = await scanTypeScriptImports(root)

  return imports.flatMap((moduleImport) =>
    rules
      .filter((rule) => rule.pattern.test(moduleImport.moduleSpecifier))
      .map((rule) => ({
        ...moduleImport,
        filePath: relative(root, moduleImport.filePath),
        rule: rule.description,
      })),
  )
}

export const assertNoImportViolations = async (
  root: string,
  rules: ImportRule[],
): Promise<void> => {
  const violations = await findImportViolations(root, rules)

  if (violations.length > 0) {
    const details = violations
      .map(
        (violation) =>
          `${violation.filePath}: ${violation.moduleSpecifier} (${violation.rule})`,
      )
      .join('\n')

    throw new Error(`Import direction violations found:\n${details}`)
  }
}
