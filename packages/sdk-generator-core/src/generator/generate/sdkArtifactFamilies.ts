import type {
  RuntimeArtifactSources,
  SdkArtifactFamilies,
} from './sdkArtifactFamilies.types'
export type {
  RuntimeArtifactSources,
  SdkArtifactFamilies,
} from './sdkArtifactFamilies.types'
import { compiler, TypeScriptFile } from '../compiler/index'
import type { OpenApi, Operation } from '../../openapi/index'
import type { Client } from '@specemit/sdk-generator-shared/types/client'
import type {
  Config,
  SdkRenderOptions,
} from '@specemit/sdk-generator-shared/types/config'
import type { Templates } from './utils/handlebars'
import { createInlineClientArtifacts, type InlineClientSource } from './client'
import { createCoreArtifacts } from './core'
import { createDocumentationArtifacts } from './docs'
import type { GeneratedSdkArtifactInput } from './artifacts'
import { collectOopSharedTypeNames, createOopSdkArtifacts } from './oop'
import { renderPackageJson } from './packageJson'
import { generateSchemas } from './schemas'
import { createGeneratedTestArtifacts } from './tests'
import {
  createTypeScriptFileContent,
  generateModelTypeNodes,
  generateTypes,
} from './types'
import {
  getOperationNamespaceName,
  getOperationResourceName,
  toSdkFileSegment,
} from '@specemit/sdk-generator-shared/generator/generate/oopUtils'
import { operationResponseTypeName } from './services'

/**
 * Included operations for SDK generation.
 * @param client - Parsed generator client whose model and operation identities are preserved.
 * @param config - Resolved generator options, including callbacks and naming behavior.
 * @returns The `Operation[]` result.
 */
const includedOperations = (
  client: Client,
  config: Pick<SdkRenderOptions, 'services'>,
): Operation[] => {
  const serviceFilter = config.services.filter
    ? new RegExp(config.services.filter)
    : undefined

  if (!config.services.export) {
    return []
  }

  return client.services.flatMap((service) =>
    service.operations.filter(
      (operation) =>
        !serviceFilter ||
        serviceFilter.test(`${operation.method} ${operation.path}`),
    ),
  )
}

/**
 * Tree type imports for SDK generation.
 * @param client - Parsed generator client whose model and operation identities are preserved.
 * @param config - Resolved generator options, including callbacks and naming behavior.
 * @returns The `ImportDeclaration[]` result.
 */
const treeTypeImports = (
  client: Client,
  config: Pick<SdkRenderOptions, 'client' | 'services' | 'types'>,
): ReturnType<typeof compiler.import.named>[] => {
  const importsByModule = new Map<string, Set<string>>()
  const operations = includedOperations(client, config)

  for (const operation of operations) {
    const names = [
      ...(operation.parameters.length
        ? [
            `${operation.name.charAt(0).toUpperCase()}${operation.name.slice(1)}Input`,
          ]
        : []),
      ...(operation.responses.length
        ? [operationResponseTypeName(operation.name)]
        : []),
    ]
    const namespacePath = toSdkFileSegment(
      getOperationNamespaceName(operation),
      'api',
    )
    const resourcePath = toSdkFileSegment(
      getOperationResourceName(operation),
      'default',
    )
    const module = `../resources/${namespacePath}/${resourcePath}.types`
    const imports = importsByModule.get(module) ?? new Set<string>()

    names.forEach((name) => imports.add(name))
    importsByModule.set(module, imports)
  }

  return [...importsByModule.entries()]
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([module, imports]) =>
      compiler.import.named({
        imports: [...imports].sort().map((name) => ({ asType: true, name })),
        module,
      }),
    )
}

/**
 * Add type script file artifact for SDK generation.
 * @param artifacts - Rendered artifacts whose paths, languages and content determine downstream metadata.
 * @param file - Source file or emitted artifact selected for this transformation.
 * @param kind - Discriminator selecting the representation or validation branch.
 * @param separator - Delimiter inserted between serialized members.
 * @returns Completion after the synchronous state change or validation.
 */
const addTypeScriptFileArtifact = (
  artifacts: GeneratedSdkArtifactInput[],
  file: TypeScriptFile | undefined,
  kind: GeneratedSdkArtifactInput['kind'],
  separator = '\n',
): void => {
  if (!file || file.isEmpty()) {
    return
  }

  artifacts.push({
    content: file.toString(separator),
    kind,
    path: file.getName(),
  })
}

/**
 * Build sdk artifact families while retaining the SDK generation conventions.
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns A Promise resolving to `SdkArtifactFamilies`; rejections retain the boundary's error translation.
 */
export const createSdkArtifactFamilies = async ({
  client,
  config,
  openApi,
  runtimeSources,
  templates,
}: {
  /**
   * Client retained by the SDK generation contract.
   */
  client: Client

  /**
   * Config retained by the SDK generation contract.
   */
  config: Config

  /**
   * Open api retained by the SDK generation contract.
   */
  openApi: OpenApi

  /**
   * Runtime sources retained by the SDK generation contract.
   */
  runtimeSources: RuntimeArtifactSources

  /**
   * Templates retained by the SDK generation contract.
   */
  templates: Templates
}): Promise<SdkArtifactFamilies> => {
  const files: Record<string, TypeScriptFile> = {
    index: new TypeScriptFile({
      dir: config.output.path,
      name: 'index.ts',
    }),
  }
  if (config.schemas.export) {
    files.schemas = new TypeScriptFile({
      dir: config.output.path,
      name: 'schemas.ts',
    })
  }
  config.plugins.forEach((plugin) => {
    files[plugin.name] = new TypeScriptFile({
      dir: config.output.path,
      name: `${plugin.name}.ts`,
    })
  })

  const sharedTypeNames = collectOopSharedTypeNames(client, config)
  const sharedTypeNodes = generateModelTypeNodes({
    client,
    config,
    names: sharedTypeNames,
  })
  const sharedTypesContent = sharedTypeNodes.length
    ? createTypeScriptFileContent(sharedTypeNodes)
    : ''

  await generateSchemas({ config, file: files.schemas, openApi })

  const artifacts: GeneratedSdkArtifactInput[] = []
  addTypeScriptFileArtifact(artifacts, files.schemas, 'source', '\n\n')
  config.plugins.forEach((plugin) => {
    addTypeScriptFileArtifact(artifacts, files[plugin.name], 'source', '\n\n')
  })

  if (sharedTypesContent) {
    artifacts.push({
      content: sharedTypesContent,
      kind: 'source',
      path: 'shared.types.ts',
    })
  }

  artifacts.push(...createOopSdkArtifacts(openApi, client, config))

  const operationsForTree = includedOperations(client, config)
  const treeTypeNodes = await generateTypes({
    client,
    config,
    mode: 'tree',
    /**
     * Operation filter for SDK generation.
     * @param operation - Operation identity or model selected by the owning workflow.
     * @returns True when the documented predicate holds; false otherwise.
     */
    operationFilter: (operation) => operationsForTree.includes(operation),
  })
  if (treeTypeNodes.length) {
    artifacts.push({
      content: createTypeScriptFileContent([
        ...treeTypeImports(client, config),
        ...treeTypeNodes,
      ]),
      kind: 'source',
      path: 'types/tree.ts',
    })
  }

  artifacts.push(
    ...createInlineClientArtifacts(
      config.client.name,
      config,
      runtimeSources.inlineClientSources,
    ),
    ...createCoreArtifacts(client, templates, config, {
      customRequestContent: runtimeSources.customRequestContent,
    }),
    ...createDocumentationArtifacts(openApi, client, config),
  )

  if (config.includeTests) {
    artifacts.push(
      ...createGeneratedTestArtifacts({
        client,
        clientName: config.client.name,
        openApi,
        outputLanguage: config.outputLanguage ?? 'typescript',
      }),
    )
  }

  const packageJsonContent = renderPackageJson(config, artifacts)
  if (packageJsonContent) {
    artifacts.push({
      content: packageJsonContent,
      kind: 'metadata',
      path: 'package.json',
    })
  }

  return {
    artifacts,
    sharedTypesContent,
  }
}
