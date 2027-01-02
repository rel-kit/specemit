/** Turns the answers of the monorepo setup into the configuration `init` saves. */
import type { SpecemitConfig } from '../services/config-file.types'
import type { SetupAnswers } from './setup.types'

/**
 * Build the configuration of a setup.
 * @param previous - Loaded configuration, whose other settings are kept.
 * @param input - Specification as the user gave it.
 * @param answers - Answers of the setup.
 * @returns The configuration with the monorepo layout, which every later command follows.
 */
export const setupConfig = (
  previous: SpecemitConfig,
  input: string,
  { targets, folders, names }: SetupAnswers,
): SpecemitConfig => ({
  ...previous,
  input,
  // The order the keys are loaded in, so saving the same answers again changes nothing.
  out: folders.sdk,
  layout: 'monorepo',
  targets: [...targets],
  sdk: { ...previous.sdk, packageName: names.sdk },
  ...(folders.mcp === undefined || names.mcp === undefined
    ? {}
    : {
        mcp: {
          ...previous.mcp,
          out: folders.mcp,
          packageName: names.mcp,
        },
      }),
})
