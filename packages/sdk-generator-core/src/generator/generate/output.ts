import type { OpenApi } from '../../openapi/index'
import type { Client } from '@specemit/sdk-generator-shared/types/client'
import type { Config } from '@specemit/sdk-generator-shared/types/config'
import type { Templates } from './utils/handlebars'
import {
  buildArtifactManifest,
  type GeneratedArtifactManifest,
} from './artifacts'
import { getPackageJsonIssues } from './packageJson'
import { validateExport } from './validateExport'
import {
  GenerationIssuesError,
  hasBlockingIssues,
} from '@specemit/sdk-generator-shared/types/issues'
import { createOutputLanguageArtifacts } from './languageArtifacts'
import { arrangePackage } from './packageStructure'
import {
  createSdkArtifactFamilies,
  type RuntimeArtifactSources,
} from './sdkArtifactFamilies'

/**
 * Block output on issues for SDK generation.
 * @param client - Parsed generator client whose model and operation identities are preserved.
 * @returns Completion after the synchronous state change or validation.
 */
const blockOutputOnIssues = (client: Client): void => {
  if (!hasBlockingIssues(client.issues)) {
    return
  }

  throw new GenerationIssuesError(client.issues ?? [])
}

/**
 * Write our OpenAPI client, using the given templates at the given output
 * @param openApi {@link OpenApi} Dereferenced OpenAPI specification
 * @param client Client containing models, schemas, and services
 * @param templates Templates wrapper with all loaded Handlebars templates
 * @param config - Resolved generator options, including callbacks and naming behavior.
 * @param runtimeSources - Preloaded custom request and inline client source text.
 * @returns A Promise resolving to `GeneratedArtifactManifest`; rejections retain the boundary's error translation.
 */
export const generateOutput = async (
  openApi: OpenApi,
  client: Client,
  templates: Templates,
  config: Config,
  runtimeSources: RuntimeArtifactSources = {},
): Promise<GeneratedArtifactManifest> => {
  if (config.services.include && config.services.asClass) {
    const regexp = new RegExp(config.services.include)
    client.services = client.services.filter((service) =>
      regexp.test(service.name),
    )
  }

  if (config.types.include) {
    const regexp = new RegExp(config.types.include)
    client.models = client.models.filter((model) => regexp.test(model.name))
  }

  blockOutputOnIssues(client)

  const { artifacts: generatedArtifactInputs, sharedTypesContent } =
    await createSdkArtifactFamilies({
      client,
      config,
      openApi,
      runtimeSources,
      templates,
    })

  client.exportValidation = validateExport({
    artifacts: generatedArtifactInputs,
    client,
    config,
    sharedTypesContent,
  })
  blockOutputOnIssues(client)

  const outputLanguageArtifacts = createOutputLanguageArtifacts({
    artifacts: generatedArtifactInputs,
    outputLanguage: config.outputLanguage ?? 'typescript',
  })
  const artifactManifest = buildArtifactManifest(
    arrangePackage(config, outputLanguageArtifacts.artifacts),
  )
  client.generatedArtifacts = artifactManifest.artifacts
  client.generatedFileTree = artifactManifest.fileTree
  client.issues = [
    ...(client.issues ?? []),
    ...getPackageJsonIssues(config),
    ...outputLanguageArtifacts.issues,
    ...artifactManifest.issues,
  ]
  blockOutputOnIssues(client)

  return artifactManifest
}
