import type Handlebars from 'handlebars'

/**
 * Templates contract used by template registration.
 */
export interface Templates {
  /**
   * Client retained by the template registration contract.
   */
  client: Handlebars.TemplateDelegate

  /**
   * Core retained by the template registration contract.
   */
  core: {
    /**
     * Api error retained by the template registration contract.
     */
    apiError: Handlebars.TemplateDelegate

    /**
     * Api request options retained by the template registration contract.
     */
    apiRequestOptions: Handlebars.TemplateDelegate

    /**
     * Api result retained by the template registration contract.
     */
    apiResult: Handlebars.TemplateDelegate

    /**
     * Base http request retained by the template registration contract.
     */
    baseHttpRequest: Handlebars.TemplateDelegate

    /**
     * Cancelable promise retained by the template registration contract.
     */
    cancelablePromise: Handlebars.TemplateDelegate

    /**
     * Http request retained by the template registration contract.
     */
    httpRequest: Handlebars.TemplateDelegate

    /**
     * Request retained by the template registration contract.
     */
    request: Handlebars.TemplateDelegate

    /**
     * Settings retained by the template registration contract.
     */
    settings: Handlebars.TemplateDelegate
  }
}

/**
 * Template registration options contract used by template registration.
 */
export type TemplateRegistrationOptions = {
  /** Immutable source texts supplied by Effect; absent sources use the synchronous legacy loader. */
  readonly sources?: Readonly<Record<string, string>>

  /**
   * Handlebars service naming pattern; registration state is isolated to its cached pack.
   */
  readonly serviceNamePattern?: string | undefined
}

/**
 * Template pack contract used by template registration.
 */
export type TemplatePack = {
  /**
   * Language retained by the template registration contract.
   */
  readonly language: 'typescript'

  /**
   * Clients retained by the template registration contract.
   */
  readonly clients: readonly ['angular', 'axios', 'fetch', 'xhr']

  /**
   * Register for template registration.
   * @param options - Options controlling this operation under the owning domain contract.
   * @returns The `Templates` result.
   */
  register(options?: TemplateRegistrationOptions): Templates
}
