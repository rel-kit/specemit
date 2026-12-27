import path from 'node:path'

import ts from 'typescript'

import type {
  GeneratedSdkArtifact,
  GeneratedSdkArtifactKind,
} from '@specemit/sdk-generator-shared/types/client'
import type { OutputLanguage } from '@specemit/sdk-generator-shared/types/config'
import type { GenerationIssue } from '@specemit/sdk-generator-shared/types/issues'
import type { GeneratedSdkArtifactInput } from './artifacts'
import { createMissingJavaScriptDeclarationsIssue } from '@specemit/sdk-generator-shared/generator/generate/issues'

/**
 * Source kinds used by SDK generation.
 */
const sourceKinds = new Set<GeneratedSdkArtifactKind>([
  'runtime',
  'source',
  'support',
])

/**
 * Test type script path under the SDK generation contract.
 * @param artifactPath - Relative artifact path used for manifest identity and lookup.
 * @returns True when the documented predicate holds; false otherwise.
 */
const isTypeScriptPath = (artifactPath: string): boolean =>
  artifactPath.endsWith('.ts') && !artifactPath.endsWith('.d.ts')

/**
 * To java script path for SDK generation.
 * @param artifactPath - Relative artifact path used for manifest identity and lookup.
 * @returns The `string` result.
 */
const toJavaScriptPath = (artifactPath: string): string =>
  isTypeScriptPath(artifactPath)
    ? artifactPath.replace(/\.ts$/, '.js')
    : artifactPath

/**
 * To declaration path for SDK generation.
 * @param artifactPath - Relative artifact path used for manifest identity and lookup.
 * @returns The `string` result.
 */
const toDeclarationPath = (artifactPath: string): string =>
  artifactPath.replace(/\.(js|ts)$/, '.d.ts')

/**
 * Test declaration required under the SDK generation contract.
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns True when the documented predicate holds; false otherwise.
 */
const isDeclarationRequired = ({
  kind,
  path: artifactPath,
}: Pick<GeneratedSdkArtifact, 'kind' | 'path'>): boolean =>
  sourceKinds.has(kind) && artifactPath.endsWith('.js')

/**
 * Transpile to java script for SDK generation.
 * @param content - Exact text or bytes consumed by this boundary.
 * @param artifactPath - Relative artifact path used for manifest identity and lookup.
 * @returns The `string` result.
 */
const transpileToJavaScript = (content: string, artifactPath: string): string =>
  rewriteRelativeJavaScriptModuleSpecifiers(
    ts.transpileModule(content, {
      compilerOptions: {
        esModuleInterop: true,
        importsNotUsedAsValues: ts.ImportsNotUsedAsValues.Remove,
        module: ts.ModuleKind.ESNext,
        target: ts.ScriptTarget.ES2022,
      },
      fileName: artifactPath,
    }).outputText,
  )

/**
 * Transpile to declaration for SDK generation.
 * @param content - Exact text or bytes consumed by this boundary.
 * @param artifactPath - Relative artifact path used for manifest identity and lookup.
 * @returns The `string` result.
 */
const transpileToDeclaration = (
  content: string,
  artifactPath: string,
): string =>
  rewriteRelativeJavaScriptModuleSpecifiers(
    ts.transpileDeclaration(content, {
      compilerOptions: {
        declaration: true,
        emitDeclarationOnly: true,
        esModuleInterop: true,
        module: ts.ModuleKind.ESNext,
        target: ts.ScriptTarget.ES2022,
      },
      fileName: artifactPath,
    }).outputText,
  )

/**
 * Test explicit module extension under the SDK generation contract.
 * @param moduleSpecifier - Import specifier emitted or resolved by this compiler stage.
 * @returns True when the documented predicate holds; false otherwise.
 */
const hasExplicitModuleExtension = (moduleSpecifier: string): boolean =>
  /\.[cm]?js$|\.json$/i.test(moduleSpecifier)

/**
 * To java script module specifier for SDK generation.
 * @param moduleSpecifier - Import specifier emitted or resolved by this compiler stage.
 * @returns The `string` result.
 */
const toJavaScriptModuleSpecifier = (moduleSpecifier: string): string => {
  if (!moduleSpecifier.startsWith('./') && !moduleSpecifier.startsWith('../')) {
    return moduleSpecifier
  }

  if (hasExplicitModuleExtension(moduleSpecifier)) {
    return moduleSpecifier
  }

  return `${moduleSpecifier}.js`
}

/**
 * Rewrite relative java script module specifiers for SDK generation.
 * @param content - Exact text or bytes consumed by this boundary.
 * @returns The `string` result.
 */
const rewriteRelativeJavaScriptModuleSpecifiers = (content: string): string =>
  content
    .replace(
      /(\bfrom\s*["'])(\.{1,2}\/[^"']+)(["'])/g,
      (_match, prefix: string, moduleSpecifier: string, suffix: string) =>
        `${prefix}${toJavaScriptModuleSpecifier(moduleSpecifier)}${suffix}`,
    )
    .replace(
      /(\bimport\s*["'])(\.{1,2}\/[^"']+)(["'])/g,
      (_match, prefix: string, moduleSpecifier: string, suffix: string) =>
        `${prefix}${toJavaScriptModuleSpecifier(moduleSpecifier)}${suffix}`,
    )
    .replace(
      /(\bimport\s*\(\s*["'])(\.{1,2}\/[^"']+)(["'])/g,
      (_match, prefix: string, moduleSpecifier: string, suffix: string) =>
        `${prefix}${toJavaScriptModuleSpecifier(moduleSpecifier)}${suffix}`,
    )

/**
 * Resolve java script declaration issues from the supplied SDK generation inputs.
 * @param artifacts - Rendered artifacts whose paths, languages and content determine downstream metadata.
 * @returns The `GenerationIssue[]` result.
 */
const getJavaScriptDeclarationIssues = (
  artifacts: readonly Pick<
    GeneratedSdkArtifact,
    'content' | 'kind' | 'language' | 'name' | 'path' | 'publishable'
  >[],
): GenerationIssue[] => {
  const paths = new Set(artifacts.map((artifact) => artifact.path))

  return artifacts
    .filter(isDeclarationRequired)
    .map((artifact) => toDeclarationPath(artifact.path))
    .filter((declarationPath) => !paths.has(declarationPath))
    .map((artifactPath) =>
      createMissingJavaScriptDeclarationsIssue({ artifactPath }),
    )
}

/**
 * Build output language artifacts while retaining the SDK generation conventions.
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns The `{ artifacts: GeneratedSdkArtifactInput[]; issues: GenerationIssue[]; }` result.
 */
export const createOutputLanguageArtifacts = ({
  artifacts,
  outputLanguage,
}: {
  /**
   * Artifacts retained by the SDK generation contract.
   */
  artifacts: readonly GeneratedSdkArtifactInput[]

  /**
   * Emitted implementation language; JavaScript retains companion type declarations.
   */
  outputLanguage: OutputLanguage
}): {
  /**
   * Artifacts retained by the SDK generation contract.
   */
  artifacts: GeneratedSdkArtifactInput[]

  /**
   * Generation issues retained with their existing public diagnostic shape.
   */
  issues: GenerationIssue[]
} => {
  if (outputLanguage === 'typescript') {
    return {
      artifacts: [...artifacts],
      issues: [],
    }
  }

  /**
   * Output artifacts for SDK generation.
   */
  const outputArtifacts = artifacts.flatMap((artifact) => {
    if (!sourceKinds.has(artifact.kind) || !isTypeScriptPath(artifact.path)) {
      return [artifact]
    }

    return [
      {
        ...artifact,
        content: transpileToJavaScript(artifact.content, artifact.path),
        language: 'javascript' as const,
        path: toJavaScriptPath(artifact.path),
      },
      {
        content: transpileToDeclaration(artifact.content, artifact.path),
        kind: 'declaration' as const,
        language: 'typescript' as const,
        path: toDeclarationPath(artifact.path),
        publishable: artifact.publishable,
        sourceLocations: artifact.sourceLocations,
      },
    ]
  })

  return {
    artifacts: outputArtifacts,
    issues: getJavaScriptDeclarationIssues(
      outputArtifacts.map((artifact) => ({
        content: artifact.content,
        kind: artifact.kind,
        language: artifact.language ?? 'text',
        name: path.posix.basename(artifact.path),
        path: artifact.path,
        publishable: artifact.publishable ?? true,
      })),
    ),
  }
}
