import {
  registerHandlebarHelpers as registerTemplateHelpers,
  registerHandlebarTemplates as registerTemplatePack,
} from '@specemit/sdk-generator-templates'
import type { Templates } from '@specemit/sdk-generator-templates'
export type { Templates } from '@specemit/sdk-generator-templates'

import type { TemplatePackOptions } from '../../effect-core/TemplatePackService'

/**
 * Register handlebar helpers for SDK generation.
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns Completion after the synchronous state change or validation.
 */
export const registerHandlebarHelpers = (
  options: TemplatePackOptions = {},
): void => {
  registerTemplateHelpers(options)
}

/**
 * Compile an isolated Handlebars template pack for one naming configuration.
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns The `Templates` result.
 */
export const registerHandlebarTemplates = (
  options: TemplatePackOptions = {},
): Templates => registerTemplatePack(options)
