import path from 'node:path'

import ts from 'typescript'

import type { Client } from '@specemit/sdk-generator-shared/types/client'
import type { SdkRenderOptions } from '@specemit/sdk-generator-shared/types/config'
import type { GenerationIssue } from '@specemit/sdk-generator-shared/types/issues'
import { hasBlockingIssues } from '@specemit/sdk-generator-shared/types/issues'
import { setUniqueTypeName } from '../../utils/core/type'
import type { GeneratedSdkArtifactInput } from './artifacts'
import {
  getOperationNamespaceName,
  getOperationResourceName,
  toPascalIdentifier,
  toSdkFileSegment,
} from '@specemit/sdk-generator-shared/generator/generate/oopUtils'
import { operationResponseTypeName, operationTypeMeta } from './services'

/**
 * Missing artifact issue for SDK generation.
 * @param artifactPath - Relative artifact path used for manifest identity and lookup.
 * @returns The `GenerationIssue` result.
 */
const missingArtifactIssue = (artifactPath: string): GenerationIssue => ({
  artifact: artifactPath,
  blocking: true,
  code: 'missing-generated-artifact',
  message: `Required generated artifact "${artifactPath}" is missing. Enable the corresponding generator output or fix the generation step before exporting the SDK package.`,
  severity: 'error',
  sourceLocation: {
    artifactPath,
    kind: 'artifact',
  },
})

/**
 * Missing export issue for SDK generation.
 * @param artifactPath - Relative artifact path used for manifest identity and lookup.
 * @param exportName - Public symbol name used by the emitted export.
 * @returns The `GenerationIssue` result.
 */
const missingExportIssue = (
  artifactPath: string,
  exportName: string,
): GenerationIssue => ({
  artifact: artifactPath,
  blocking: true,
  code: 'missing-generated-export',
  message: `Required export "${exportName}" is missing from "${artifactPath}". The SDK package would be incomplete.`,
  severity: 'error',
  sourceLocation: {
    artifactPath,
    kind: 'artifact',
  },
})

/**
 * Invalid artifact issue for SDK generation.
 * @param artifactPath - Relative artifact path used for manifest identity and lookup.
 * @param message - Human-readable diagnostic text; telemetry omits sensitive payloads.
 * @returns The `GenerationIssue` result.
 */
const invalidArtifactIssue = (
  artifactPath: string,
  message: string,
): GenerationIssue => ({
  artifact: artifactPath,
  blocking: true,
  code: 'invalid-generated-artifact',
  message: `Generated artifact "${artifactPath}" is invalid: ${message}`,
  severity: 'error',
  sourceLocation: {
    artifactPath,
    kind: 'artifact',
  },
})

/**
 * Relative module specifiers for SDK generation.
 * @param content - Exact text or bytes consumed by this boundary.
 * @returns The `string[]` result.
 */
const relativeModuleSpecifiers = (content: string): string[] =>
  [...content.matchAll(/\b(?:from|import)\s*['"](\.{1,2}\/[^'"]+)['"]/g)].map(
    (match) => match[1]!,
  )

/**
 * Resolve type script module path according to the SDK generation contract.
 * @param fromPath - Source module path used to compute a relative import.
 * @param moduleSpecifier - Import specifier emitted or resolved by this compiler stage.
 * @param artifactPaths - Relative artifact paths used for manifest construction.
 * @returns The `string | undefined` result.
 */
const resolveTypeScriptModulePath = (
  fromPath: string,
  moduleSpecifier: string,
  artifactPaths: Set<string>,
): string | undefined => {
  const basePath = path.posix.normalize(
    path.posix.join(path.posix.dirname(fromPath), moduleSpecifier),
  )
  const candidates = [
    `${basePath}.ts`,
    `${basePath}.d.ts`,
    path.posix.join(basePath, 'index.ts'),
    path.posix.join(basePath, 'index.d.ts'),
  ]

  return candidates.find((candidate) => artifactPaths.has(candidate))
}

/**
 * Validate split type artifacts for SDK generation.
 * @param artifacts - Rendered artifacts whose paths, languages and content determine downstream metadata.
 * @returns The `GenerationIssue[]` result.
 */
const validateSplitTypeArtifacts = (
  artifacts: readonly Pick<GeneratedSdkArtifactInput, 'content' | 'path'>[],
): GenerationIssue[] => {
  const artifactPaths = new Set(artifacts.map((artifact) => artifact.path))
  const artifactContent = new Map(
    artifacts.map((artifact) => [artifact.path, artifact.content]),
  )

  /**
   * Semantic artifacts for SDK generation.
   */
  const semanticArtifacts = artifacts.filter(
    (artifact) =>
      artifact.path === 'index.ts' ||
      artifact.path === 'types/tree.ts' ||
      /^resources\/[^/]+\/index\.ts$/.test(artifact.path) ||
      /^resources\/.+\.types\.ts$/.test(artifact.path),
  )
  const issues: GenerationIssue[] = []

  semanticArtifacts.forEach((artifact) => {
    const sourceFile = ts.createSourceFile(
      artifact.path,
      artifact.content,
      ts.ScriptTarget.Latest,
      true,
      ts.ScriptKind.TS,
    )

    ;(
      sourceFile as ts.SourceFile & {
        /**
         * Parse diagnostics retained by the SDK generation contract.
         */
        parseDiagnostics: readonly ts.Diagnostic[]
      }
    ).parseDiagnostics.forEach((diagnostic) => {
      issues.push(
        invalidArtifactIssue(
          artifact.path,
          ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n'),
        ),
      )
    })

    relativeModuleSpecifiers(artifact.content).forEach((moduleSpecifier) => {
      if (
        !resolveTypeScriptModulePath(
          artifact.path,
          moduleSpecifier,
          artifactPaths,
        )
      ) {
        issues.push(
          invalidArtifactIssue(
            artifact.path,
            `Cannot resolve module "${moduleSpecifier}".`,
          ),
        )
      }
    })
  })

  const semanticOptions: ts.CompilerOptions = {
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    noEmit: true,
    skipLibCheck: true,
    target: ts.ScriptTarget.ES2022,
  }
  const host = ts.createCompilerHost(semanticOptions)
  const defaultFileExists = host.fileExists.bind(host)
  const defaultReadFile = host.readFile.bind(host)
  const defaultGetSourceFile = host.getSourceFile.bind(host)

  /**
   * Normalize path according to the SDK generation contract.
   * @param fileName - Filename selected for emitted output or source attribution.
   * @returns The `string` result.
   */
  const normalizePath = (fileName: string) => path.posix.normalize(fileName)

  host.fileExists = (fileName) =>
    artifactContent.has(normalizePath(fileName)) || defaultFileExists(fileName)
  host.readFile = (fileName) =>
    artifactContent.get(normalizePath(fileName)) ?? defaultReadFile(fileName)
  host.getSourceFile = (
    fileName,
    languageVersion,
    onError,
    shouldCreateNewSourceFile,
  ) => {
    const content = artifactContent.get(normalizePath(fileName))
    if (content !== undefined) {
      return ts.createSourceFile(fileName, content, languageVersion, true)
    }

    return defaultGetSourceFile(
      fileName,
      languageVersion,
      onError,
      shouldCreateNewSourceFile,
    )
  }
  host.resolveModuleNames = (moduleNames, containingFile) =>
    moduleNames.map((moduleName) => {
      if (moduleName.startsWith('.')) {
        const resolvedPath = resolveTypeScriptModulePath(
          normalizePath(containingFile),
          moduleName,
          artifactPaths,
        )

        if (resolvedPath) {
          return {
            extension: resolvedPath.endsWith('.d.ts')
              ? ts.Extension.Dts
              : ts.Extension.Ts,
            resolvedFileName: resolvedPath,
          }
        }
      }

      return ts.resolveModuleName(
        moduleName,
        containingFile,
        semanticOptions,
        host,
      ).resolvedModule
    })

  const program = ts.createProgram({
    host,
    options: semanticOptions,
    rootNames: semanticArtifacts.map((artifact) => artifact.path),
  })

  semanticArtifacts.forEach((artifact) => {
    const sourceFile = program.getSourceFile(artifact.path)
    if (!sourceFile) {
      return
    }

    program.getSemanticDiagnostics(sourceFile).forEach((diagnostic) => {
      if (diagnostic.code === 2307) {
        return
      }

      issues.push(
        invalidArtifactIssue(
          artifact.path,
          ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n'),
        ),
      )
    })
  })

  return issues
}

/**
 * Validate export for SDK generation.
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns The `ClientExportValidationState` result.
 */
export const validateExport = ({
  artifacts = [],
  client,
  config,
  sharedTypesContent,
}: {
  /**
   * Artifacts retained by the SDK generation contract.
   */
  artifacts?: readonly Pick<GeneratedSdkArtifactInput, 'content' | 'path'>[]

  /**
   * Client retained by the SDK generation contract.
   */
  client: Client

  /**
   * Config retained by the SDK generation contract.
   */
  config: SdkRenderOptions

  /**
   * Shared types content retained by the SDK generation contract.
   */
  sharedTypesContent?: string
}): NonNullable<Client['exportValidation']> => {
  const issues = [...(client.issues ?? [])]
  const requiredArtifacts = ['index.ts', 'client.ts', 'resources/resource.ts']
  const requiredExports: string[] = []

  const serviceFilter = config.services.filter
    ? new RegExp(config.services.filter)
    : undefined
  const operations = config.services.export
    ? client.services.flatMap((service) =>
        service.operations.filter(
          (operation) =>
            !serviceFilter ||
            serviceFilter.test(`${operation.method} ${operation.path}`),
        ),
      )
    : []
  const artifactContent = new Map(
    artifacts.map((artifact) => [artifact.path, artifact.content]),
  )

  if (config.package) {
    requiredArtifacts.push('package.json')
  }

  if (config.exportCore) {
    requiredArtifacts.push(
      'core/ApiError.ts',
      'core/ApiRequestOptions.ts',
      'core/ApiResult.ts',
      'core/CancelablePromise.ts',
      'core/OpenAPI.ts',
      'core/request.ts',
    )
  }

  if (config.types.tree) {
    requiredArtifacts.push('types/tree.ts')
    const treeTypesContent = artifactContent.get('types/tree.ts')
    if (!treeTypesContent) {
      issues.push(missingArtifactIssue('types/tree.ts'))
    } else if (!treeTypesContent.includes('export type $OpenApiTs')) {
      issues.push(missingExportIssue('types/tree.ts', '$OpenApiTs'))
    }
  }

  operations.forEach((operation) => {
    requiredExports.push(operation.name)
  })

  issues.push(...validateSplitTypeArtifacts(artifacts))

  const resourceTypeArtifacts = new Set<string>()
  operations.forEach((operation) => {
    const namespacePath = toSdkFileSegment(
      getOperationNamespaceName(operation),
      'api',
    )
    const resourcePath = toSdkFileSegment(
      getOperationResourceName(operation),
      'default',
    )
    const artifactPath = `resources/${namespacePath}/${resourcePath}.types.ts`
    const schemaArtifactPath = `resources/${namespacePath}/${resourcePath}.schemas.ts`

    if (!resourceTypeArtifacts.has(artifactPath)) {
      resourceTypeArtifacts.add(artifactPath)
      requiredArtifacts.push(artifactPath)
      requiredArtifacts.push(schemaArtifactPath)
      if (!artifactContent.has(artifactPath)) {
        issues.push(missingArtifactIssue(artifactPath))
      }
    }

    const operationTypeExports = [
      setUniqueTypeName({
        client,
        meta: operationTypeMeta(operation),
        /**
         * Name transformer for SDK generation.
         * @param name - Name used by this operation; casing and escaping follow the owning domain rules.
         * @returns The `string` result.
         */
        nameTransformer: (name) =>
          `${toPascalIdentifier(name, 'Operation')}Input`,
      }).name || `${toPascalIdentifier(operation.name, 'Operation')}Input`,
      setUniqueTypeName({
        client,
        meta: operationTypeMeta(operation),
        nameTransformer: operationResponseTypeName,
      }).name || operationResponseTypeName(operation.name),
    ].filter(Boolean)
    const content = artifactContent.get(artifactPath)

    operationTypeExports.forEach((exportName) => {
      requiredExports.push(exportName)
      if (content && !content.includes(`export type ${exportName}`)) {
        issues.push(missingExportIssue(artifactPath, exportName))
      }
    })
  })

  const alreadyMissingArtifacts = new Set(
    issues
      .filter((issue) => issue.code === 'missing-generated-artifact')
      .map((issue) => issue.artifact)
      .filter((artifact): artifact is string => Boolean(artifact)),
  )
  requiredArtifacts.forEach((artifactPath) => {
    if (
      !artifactContent.has(artifactPath) &&
      !alreadyMissingArtifacts.has(artifactPath)
    ) {
      issues.push(missingArtifactIssue(artifactPath))
    }
  })

  client.issues = issues

  const blocking = hasBlockingIssues(issues)

  /**
   * Missing artifacts for SDK generation.
   */
  const missingArtifacts = issues
    .filter((issue) => issue.code === 'missing-generated-artifact')
    .map((issue) => issue.artifact)
    .filter((artifact): artifact is string => Boolean(artifact))

  /**
   * Missing exports for SDK generation.
   */
  const missingExports = issues
    .filter((issue) => issue.code === 'missing-generated-export')
    .map((issue) => issue.message.match(/"([^"]+)"/)?.[1])
    .filter((exportName): exportName is string => Boolean(exportName))

  return {
    hasBlockingIssues: blocking,
    missingArtifacts,
    missingExports,
    requiredArtifacts,
    requiredExports,
    validated: true,
  }
}
