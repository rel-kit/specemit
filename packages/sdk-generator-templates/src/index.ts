/** Compatibility exports delegate to their owning domain without adding execution or instrumentation. */
export {
  registerHandlebarHelpers,
  registerHandlebarTemplates,
  typescriptTemplatePack,
  typescriptTemplateSourceUrls,
  typescriptTemplateSourceIdentity,
} from './typescript/register'
export type {
  TemplatePack,
  TemplateRegistrationOptions,
  Templates,
} from './typescript/types'
