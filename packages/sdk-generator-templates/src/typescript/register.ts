import camelCase from 'camelcase'
import Handlebars from 'handlebars'
import { readFileSync } from 'node:fs'
import metadata from '../../package.json'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import type {
  TemplatePack,
  TemplateRegistrationOptions,
  Templates,
} from './types'

/**
 * Current directory used by template registration.
 */
const currentDirectory = path.dirname(fileURLToPath(import.meta.url))

/**
 * Handle template path for template registration.
 * @param combinedPath - Logical source identity under the TypeScript template pack.
 * @param sources - Optional frozen sources loaded by the Effect filesystem capability.
 * @returns Exact template text; caller-provided sources avoid compatibility filesystem reads.
 * @throws Error - A source is missing or synchronous legacy filesystem reading fails.
 */
function handleTemplatePath(
  combinedPath: string,
  sources?: Readonly<Record<string, string>>,
): string {
  if (sources) {
    const source = sources[combinedPath]
    if (source === undefined)
      throw new Error(`Missing template source: ${combinedPath}`)
    return source
  }
  const templatePath = path.resolve(
    currentDirectory,
    `./templates/${combinedPath}.hbs`,
  )
  return readFileSync(templatePath, 'utf8')
}

/**
 * Build transform service name while retaining the template registration conventions.
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns The `(name: string) => string` result.
 */
const createTransformServiceName =
  (options: TemplateRegistrationOptions) =>
  (name: string): string => {
    if (options.serviceNamePattern) {
      return options.serviceNamePattern.replace('{{name}}', name)
    }
    return name
  }

/**
 * Register helpers for for template registration.
 * @param handlebars - Handlebars supplied to this operation under its declared contract.
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns Completion after the synchronous state change or validation.
 */
const registerHelpersFor = (
  handlebars: typeof Handlebars,
  options: TemplateRegistrationOptions = {},
): void => {
  handlebars.registerHelper('camelCase', camelCase)

  handlebars.registerHelper(
    'equals',
    function (
      this: unknown,
      a: string,
      b: string,
      options: Handlebars.HelperOptions,
    ) {
      return a === b ? options.fn(this) : options.inverse(this)
    },
  )

  handlebars.registerHelper('ifdef', function (this: unknown, ...args): string {
    const options = args.pop()
    if (!args.every((value) => !value)) {
      return options.fn(this)
    }
    return options.inverse(this)
  })

  handlebars.registerHelper(
    'notEquals',
    function (
      this: unknown,
      a: string,
      b: string,
      options: Handlebars.HelperOptions,
    ) {
      return a !== b ? options.fn(this) : options.inverse(this)
    },
  )

  handlebars.registerHelper(
    'transformServiceName',
    createTransformServiceName(options),
  )
}

/**
 * Register compatibility helpers on the public Handlebars singleton.
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns Completion after the synchronous state change or validation.
 */
export const registerHandlebarHelpers = (
  options: TemplateRegistrationOptions = {},
): void => registerHelpersFor(Handlebars, options)

/**
 * Read all the Handlebar templates that we need and return a wrapper object
 * so we can easily access the templates in our generator/write functions.
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns The `Templates` result.
 */
export const registerHandlebarTemplates = (
  options: TemplateRegistrationOptions = {},
): Templates => {
  try {
    /** Exact client.hbs text supplied by the owning Layer or synchronous compatibility loader. */
    const templateClientPath = handleTemplatePath('client', options.sources)

    /** Exact core/angular/getHeaders.hbs text supplied by the owning Layer or synchronous compatibility loader. */
    const angularGetHeadersPath = handleTemplatePath(
      'core/angular/getHeaders',
      options.sources,
    )

    /** Exact core/angular/getRequestBody.hbs text supplied by the owning Layer or synchronous compatibility loader. */
    const angularGetRequestBodyPath = handleTemplatePath(
      'core/angular/getRequestBody',
      options.sources,
    )

    /** Exact core/angular/getResponseBody.hbs text supplied by the owning Layer or synchronous compatibility loader. */
    const angularGetResponseBodyPath = handleTemplatePath(
      'core/angular/getResponseBody',
      options.sources,
    )

    /** Exact core/angular/getResponseHeader.hbs text supplied by the owning Layer or synchronous compatibility loader. */
    const angularGetResponseHeaderPath = handleTemplatePath(
      'core/angular/getResponseHeader',
      options.sources,
    )

    /** Exact core/angular/request.hbs text supplied by the owning Layer or synchronous compatibility loader. */
    const angularRequestPath = handleTemplatePath(
      'core/angular/request',
      options.sources,
    )

    /** Exact core/angular/sendRequest.hbs text supplied by the owning Layer or synchronous compatibility loader. */
    const angularSendRequestPath = handleTemplatePath(
      'core/angular/sendRequest',
      options.sources,
    )

    /** Exact core/ApiError.hbs text supplied by the owning Layer or synchronous compatibility loader. */
    const templateCoreApiErrorPath = handleTemplatePath(
      'core/ApiError',
      options.sources,
    )

    /** Exact core/ApiRequestOptions.hbs text supplied by the owning Layer or synchronous compatibility loader. */
    const templateCoreApiRequestOptionsPath = handleTemplatePath(
      'core/ApiRequestOptions',
      options.sources,
    )

    /** Exact core/ApiResult.hbs text supplied by the owning Layer or synchronous compatibility loader. */
    const templateCoreApiResultPath = handleTemplatePath(
      'core/ApiResult',
      options.sources,
    )

    /** Exact core/axios/getHeaders.hbs text supplied by the owning Layer or synchronous compatibility loader. */
    const axiosGetHeadersPath = handleTemplatePath(
      'core/axios/getHeaders',
      options.sources,
    )

    /** Exact core/axios/getRequestBody.hbs text supplied by the owning Layer or synchronous compatibility loader. */
    const axiosGetRequestBodyPath = handleTemplatePath(
      'core/axios/getRequestBody',
      options.sources,
    )

    /** Exact core/axios/getResponseBody.hbs text supplied by the owning Layer or synchronous compatibility loader. */
    const axiosGetResponseBodyPath = handleTemplatePath(
      'core/axios/getResponseBody',
      options.sources,
    )

    /** Exact core/axios/getResponseHeader.hbs text supplied by the owning Layer or synchronous compatibility loader. */
    const axiosGetResponseHeaderPath = handleTemplatePath(
      'core/axios/getResponseHeader',
      options.sources,
    )

    /** Exact core/axios/request.hbs text supplied by the owning Layer or synchronous compatibility loader. */
    const axiosRequestPath = handleTemplatePath(
      'core/axios/request',
      options.sources,
    )

    /** Exact core/axios/sendRequest.hbs text supplied by the owning Layer or synchronous compatibility loader. */
    const axiosSendRequestPath = handleTemplatePath(
      'core/axios/sendRequest',
      options.sources,
    )

    /** Exact core/BaseHttpRequest.hbs text supplied by the owning Layer or synchronous compatibility loader. */
    const templateCoreBaseHttpRequestPath = handleTemplatePath(
      'core/BaseHttpRequest',
      options.sources,
    )

    /** Exact core/CancelablePromise.hbs text supplied by the owning Layer or synchronous compatibility loader. */
    const templateCancelablePromisePath = handleTemplatePath(
      'core/CancelablePromise',
      options.sources,
    )

    /** Exact core/fetch/getHeaders.hbs text supplied by the owning Layer or synchronous compatibility loader. */
    const fetchGetHeadersPath = handleTemplatePath(
      'core/fetch/getHeaders',
      options.sources,
    )

    /** Exact core/fetch/getRequestBody.hbs text supplied by the owning Layer or synchronous compatibility loader. */
    const fetchGetRequestBodyPath = handleTemplatePath(
      'core/fetch/getRequestBody',
      options.sources,
    )

    /** Exact core/fetch/getResponseBody.hbs text supplied by the owning Layer or synchronous compatibility loader. */
    const fetchGetResponseBodyPath = handleTemplatePath(
      'core/fetch/getResponseBody',
      options.sources,
    )

    /** Exact core/fetch/getResponseHeader.hbs text supplied by the owning Layer or synchronous compatibility loader. */
    const fetchGetResponseHeaderPath = handleTemplatePath(
      'core/fetch/getResponseHeader',
      options.sources,
    )

    /** Exact core/fetch/request.hbs text supplied by the owning Layer or synchronous compatibility loader. */
    const fetchRequestPath = handleTemplatePath(
      'core/fetch/request',
      options.sources,
    )

    /** Exact core/fetch/sendRequest.hbs text supplied by the owning Layer or synchronous compatibility loader. */
    const fetchSendRequestPath = handleTemplatePath(
      'core/fetch/sendRequest',
      options.sources,
    )

    /** Exact core/functions/base64.hbs text supplied by the owning Layer or synchronous compatibility loader. */
    const functionBase64Path = handleTemplatePath(
      'core/functions/base64',
      options.sources,
    )

    /** Exact core/functions/catchErrorCodes.hbs text supplied by the owning Layer or synchronous compatibility loader. */
    const functionCatchErrorCodesPath = handleTemplatePath(
      'core/functions/catchErrorCodes',
      options.sources,
    )

    /** Exact core/functions/getFormData.hbs text supplied by the owning Layer or synchronous compatibility loader. */
    const functionGetFormDataPath = handleTemplatePath(
      'core/functions/getFormData',
      options.sources,
    )

    /** Exact core/functions/getQueryString.hbs text supplied by the owning Layer or synchronous compatibility loader. */
    const functionGetQueryStringPath = handleTemplatePath(
      'core/functions/getQueryString',
      options.sources,
    )

    /** Exact core/functions/getRedirectResult.hbs text supplied by the owning Layer or synchronous compatibility loader. */
    const functionGetRedirectResultPath = handleTemplatePath(
      'core/functions/getRedirectResult',
      options.sources,
    )

    /** Exact core/functions/parseResponseText.hbs text supplied by the owning Layer or synchronous compatibility loader. */
    const functionParseResponseTextPath = handleTemplatePath(
      'core/functions/parseResponseText',
      options.sources,
    )

    /** Exact core/functions/serializeParameter.hbs text supplied by the owning Layer or synchronous compatibility loader. */
    const functionSerializeParameterPath = handleTemplatePath(
      'core/functions/serializeParameter',
      options.sources,
    )

    /** Exact core/functions/getUrl.hbs text supplied by the owning Layer or synchronous compatibility loader. */
    const functionGetUrlPath = handleTemplatePath(
      'core/functions/getUrl',
      options.sources,
    )

    /** Exact core/functions/getSecurityAuth.hbs text supplied by the owning Layer or synchronous compatibility loader. */
    const functionGetSecurityAuthPath = handleTemplatePath(
      'core/functions/getSecurityAuth',
      options.sources,
    )

    /** Exact core/functions/isBlob.hbs text supplied by the owning Layer or synchronous compatibility loader. */
    const functionIsBlobPath = handleTemplatePath(
      'core/functions/isBlob',
      options.sources,
    )

    /** Exact core/functions/isFormData.hbs text supplied by the owning Layer or synchronous compatibility loader. */
    const functionIsFormDataPath = handleTemplatePath(
      'core/functions/isFormData',
      options.sources,
    )

    /** Exact core/functions/isString.hbs text supplied by the owning Layer or synchronous compatibility loader. */
    const functionIsStringPath = handleTemplatePath(
      'core/functions/isString',
      options.sources,
    )

    /** Exact core/functions/isStringWithValue.hbs text supplied by the owning Layer or synchronous compatibility loader. */
    const functionIsStringWithValuePath = handleTemplatePath(
      'core/functions/isStringWithValue',
      options.sources,
    )

    /** Exact core/functions/isSuccess.hbs text supplied by the owning Layer or synchronous compatibility loader. */
    const functionIsSuccessPath = handleTemplatePath(
      'core/functions/isSuccess',
      options.sources,
    )

    /** Exact core/functions/resolve.hbs text supplied by the owning Layer or synchronous compatibility loader. */
    const functionResolvePath = handleTemplatePath(
      'core/functions/resolve',
      options.sources,
    )

    /** Exact core/HttpRequest.hbs text supplied by the owning Layer or synchronous compatibility loader. */
    const templateCoreHttpRequestPath = handleTemplatePath(
      'core/HttpRequest',
      options.sources,
    )

    /** Exact core/OpenAPI.hbs text supplied by the owning Layer or synchronous compatibility loader. */
    const templateCoreSettingsPath = handleTemplatePath(
      'core/OpenAPI',
      options.sources,
    )

    /** Exact core/request.hbs text supplied by the owning Layer or synchronous compatibility loader. */
    const templateCoreRequestPath = handleTemplatePath(
      'core/request',
      options.sources,
    )

    /** Exact core/xhr/getHeaders.hbs text supplied by the owning Layer or synchronous compatibility loader. */
    const xhrGetHeadersPath = handleTemplatePath(
      'core/xhr/getHeaders',
      options.sources,
    )

    /** Exact core/xhr/getRequestBody.hbs text supplied by the owning Layer or synchronous compatibility loader. */
    const xhrGetRequestBodyPath = handleTemplatePath(
      'core/xhr/getRequestBody',
      options.sources,
    )

    /** Exact core/xhr/getResponseBody.hbs text supplied by the owning Layer or synchronous compatibility loader. */
    const xhrGetResponseBodyPath = handleTemplatePath(
      'core/xhr/getResponseBody',
      options.sources,
    )

    /** Exact core/xhr/getResponseHeader.hbs text supplied by the owning Layer or synchronous compatibility loader. */
    const xhrGetResponseHeaderPath = handleTemplatePath(
      'core/xhr/getResponseHeader',
      options.sources,
    )

    /** Exact core/xhr/request.hbs text supplied by the owning Layer or synchronous compatibility loader. */
    const xhrRequestPath = handleTemplatePath(
      'core/xhr/request',
      options.sources,
    )

    /** Exact core/xhr/sendRequest.hbs text supplied by the owning Layer or synchronous compatibility loader. */
    const xhrSendRequestPath = handleTemplatePath(
      'core/xhr/sendRequest',
      options.sources,
    )

    const handlebars = Handlebars.create()
    registerHelpersFor(handlebars, options)
    // Main templates (entry points for the files we write to disk)
    const templates: Templates = {
      client: handlebars.compile(templateClientPath),
      core: {
        // apiError: Handlebars.template(templateCoreApiError),
        apiError: handlebars.compile(templateCoreApiErrorPath),
        // apiRequestOptions: Handlebars.template(templateCoreApiRequestOptions),
        apiRequestOptions: handlebars.compile(
          templateCoreApiRequestOptionsPath,
        ),
        // apiResult: Handlebars.template(templateCoreApiResult),
        apiResult: handlebars.compile(templateCoreApiResultPath),
        // baseHttpRequest: Handlebars.template(templateCoreBaseHttpRequest),
        baseHttpRequest: handlebars.compile(templateCoreBaseHttpRequestPath),
        // cancelablePromise: Handlebars.template(templateCancelablePromise),
        cancelablePromise: handlebars.compile(templateCancelablePromisePath),
        // httpRequest: Handlebars.template(templateCoreHttpRequest),
        httpRequest: handlebars.compile(templateCoreHttpRequestPath),
        // request: Handlebars.template(templateCoreRequest),
        request: handlebars.compile(templateCoreRequestPath),
        settings: handlebars.compile(templateCoreSettingsPath),
      },
    }

    // Generic functions used in 'request' file @see src/templates/core/request.hbs for more info
    handlebars.registerPartial(
      'functions/base64',
      handlebars.compile(functionBase64Path),
    )
    handlebars.registerPartial(
      'functions/catchErrorCodes',
      handlebars.compile(functionCatchErrorCodesPath),
    )
    handlebars.registerPartial(
      'functions/getFormData',
      handlebars.compile(functionGetFormDataPath),
    )
    handlebars.registerPartial(
      'functions/getQueryString',
      handlebars.compile(functionGetQueryStringPath),
    )
    handlebars.registerPartial(
      'functions/getRedirectResult',
      handlebars.compile(functionGetRedirectResultPath),
    )
    handlebars.registerPartial(
      'functions/parseResponseText',
      handlebars.compile(functionParseResponseTextPath),
    )
    handlebars.registerPartial(
      'functions/serializeParameter',
      handlebars.compile(functionSerializeParameterPath),
    )
    handlebars.registerPartial(
      'functions/getUrl',
      handlebars.compile(functionGetUrlPath),
    )
    handlebars.registerPartial(
      'functions/getSecurityAuth',
      handlebars.compile(functionGetSecurityAuthPath),
    )
    handlebars.registerPartial(
      'functions/isBlob',
      handlebars.compile(functionIsBlobPath),
    )
    handlebars.registerPartial(
      'functions/isFormData',
      handlebars.compile(functionIsFormDataPath),
    )
    handlebars.registerPartial(
      'functions/isString',
      handlebars.compile(functionIsStringPath),
    )
    handlebars.registerPartial(
      'functions/isStringWithValue',
      handlebars.compile(functionIsStringWithValuePath),
    )
    handlebars.registerPartial(
      'functions/isSuccess',
      handlebars.compile(functionIsSuccessPath),
    )
    handlebars.registerPartial(
      'functions/resolve',
      handlebars.compile(functionResolvePath),
    )

    // // Specific files for the fetch client implementation
    handlebars.registerPartial(
      'fetch/getHeaders',
      handlebars.compile(fetchGetHeadersPath),
    )
    handlebars.registerPartial(
      'fetch/getRequestBody',
      handlebars.compile(fetchGetRequestBodyPath),
    )
    handlebars.registerPartial(
      'fetch/getResponseBody',
      handlebars.compile(fetchGetResponseBodyPath),
    )
    handlebars.registerPartial(
      'fetch/getResponseHeader',
      handlebars.compile(fetchGetResponseHeaderPath),
    )
    handlebars.registerPartial(
      'fetch/request',
      handlebars.compile(fetchRequestPath),
    )
    handlebars.registerPartial(
      'fetch/sendRequest',
      handlebars.compile(fetchSendRequestPath),
    )

    // // Specific files for the xhr client implementation
    handlebars.registerPartial(
      'xhr/getHeaders',
      handlebars.compile(xhrGetHeadersPath),
    )
    handlebars.registerPartial(
      'xhr/getRequestBody',
      handlebars.compile(xhrGetRequestBodyPath),
    )
    handlebars.registerPartial(
      'xhr/getResponseBody',
      handlebars.compile(xhrGetResponseBodyPath),
    )
    handlebars.registerPartial(
      'xhr/getResponseHeader',
      handlebars.compile(xhrGetResponseHeaderPath),
    )
    handlebars.registerPartial(
      'xhr/request',
      handlebars.compile(xhrRequestPath),
    )
    handlebars.registerPartial(
      'xhr/sendRequest',
      handlebars.compile(xhrSendRequestPath),
    )

    // // Specific files for the axios client implementation
    handlebars.registerPartial(
      'axios/getHeaders',
      handlebars.compile(axiosGetHeadersPath),
    )
    handlebars.registerPartial(
      'axios/getRequestBody',
      handlebars.compile(axiosGetRequestBodyPath),
    )
    handlebars.registerPartial(
      'axios/getResponseBody',
      handlebars.compile(axiosGetResponseBodyPath),
    )
    handlebars.registerPartial(
      'axios/getResponseHeader',
      handlebars.compile(axiosGetResponseHeaderPath),
    )
    handlebars.registerPartial(
      'axios/request',
      handlebars.compile(axiosRequestPath),
    )
    handlebars.registerPartial(
      'axios/sendRequest',
      handlebars.compile(axiosSendRequestPath),
    )

    // // Specific files for the angular client implementation
    handlebars.registerPartial(
      'angular/getHeaders',
      handlebars.compile(angularGetHeadersPath),
    )
    handlebars.registerPartial(
      'angular/getRequestBody',
      handlebars.compile(angularGetRequestBodyPath),
    )
    handlebars.registerPartial(
      'angular/getResponseBody',
      handlebars.compile(angularGetResponseBodyPath),
    )
    handlebars.registerPartial(
      'angular/getResponseHeader',
      handlebars.compile(angularGetResponseHeaderPath),
    )
    handlebars.registerPartial(
      'angular/request',
      handlebars.compile(angularRequestPath),
    )
    handlebars.registerPartial(
      'angular/sendRequest',
      handlebars.compile(angularSendRequestPath),
    )

    return templates
  } catch (error) {
    throw error
  }
}

/** Immutable source URLs used by the Effect template-input cache; importing this catalog performs no I/O. */
export const typescriptTemplateSourceUrls = Object.freeze({
  client: new URL('./templates/client.hbs', import.meta.url).href,
  'core/angular/getHeaders': new URL(
    './templates/core/angular/getHeaders.hbs',
    import.meta.url,
  ).href,
  'core/angular/getRequestBody': new URL(
    './templates/core/angular/getRequestBody.hbs',
    import.meta.url,
  ).href,
  'core/angular/getResponseBody': new URL(
    './templates/core/angular/getResponseBody.hbs',
    import.meta.url,
  ).href,
  'core/angular/getResponseHeader': new URL(
    './templates/core/angular/getResponseHeader.hbs',
    import.meta.url,
  ).href,
  'core/angular/request': new URL(
    './templates/core/angular/request.hbs',
    import.meta.url,
  ).href,
  'core/angular/sendRequest': new URL(
    './templates/core/angular/sendRequest.hbs',
    import.meta.url,
  ).href,
  'core/ApiError': new URL('./templates/core/ApiError.hbs', import.meta.url)
    .href,
  'core/ApiRequestOptions': new URL(
    './templates/core/ApiRequestOptions.hbs',
    import.meta.url,
  ).href,
  'core/ApiResult': new URL('./templates/core/ApiResult.hbs', import.meta.url)
    .href,
  'core/axios/getHeaders': new URL(
    './templates/core/axios/getHeaders.hbs',
    import.meta.url,
  ).href,
  'core/axios/getRequestBody': new URL(
    './templates/core/axios/getRequestBody.hbs',
    import.meta.url,
  ).href,
  'core/axios/getResponseBody': new URL(
    './templates/core/axios/getResponseBody.hbs',
    import.meta.url,
  ).href,
  'core/axios/getResponseHeader': new URL(
    './templates/core/axios/getResponseHeader.hbs',
    import.meta.url,
  ).href,
  'core/axios/request': new URL(
    './templates/core/axios/request.hbs',
    import.meta.url,
  ).href,
  'core/axios/sendRequest': new URL(
    './templates/core/axios/sendRequest.hbs',
    import.meta.url,
  ).href,
  'core/BaseHttpRequest': new URL(
    './templates/core/BaseHttpRequest.hbs',
    import.meta.url,
  ).href,
  'core/CancelablePromise': new URL(
    './templates/core/CancelablePromise.hbs',
    import.meta.url,
  ).href,
  'core/fetch/getHeaders': new URL(
    './templates/core/fetch/getHeaders.hbs',
    import.meta.url,
  ).href,
  'core/fetch/getRequestBody': new URL(
    './templates/core/fetch/getRequestBody.hbs',
    import.meta.url,
  ).href,
  'core/fetch/getResponseBody': new URL(
    './templates/core/fetch/getResponseBody.hbs',
    import.meta.url,
  ).href,
  'core/fetch/getResponseHeader': new URL(
    './templates/core/fetch/getResponseHeader.hbs',
    import.meta.url,
  ).href,
  'core/fetch/request': new URL(
    './templates/core/fetch/request.hbs',
    import.meta.url,
  ).href,
  'core/fetch/sendRequest': new URL(
    './templates/core/fetch/sendRequest.hbs',
    import.meta.url,
  ).href,
  'core/functions/base64': new URL(
    './templates/core/functions/base64.hbs',
    import.meta.url,
  ).href,
  'core/functions/catchErrorCodes': new URL(
    './templates/core/functions/catchErrorCodes.hbs',
    import.meta.url,
  ).href,
  'core/functions/getFormData': new URL(
    './templates/core/functions/getFormData.hbs',
    import.meta.url,
  ).href,
  'core/functions/getQueryString': new URL(
    './templates/core/functions/getQueryString.hbs',
    import.meta.url,
  ).href,
  'core/functions/getRedirectResult': new URL(
    './templates/core/functions/getRedirectResult.hbs',
    import.meta.url,
  ).href,
  'core/functions/parseResponseText': new URL(
    './templates/core/functions/parseResponseText.hbs',
    import.meta.url,
  ).href,
  'core/functions/serializeParameter': new URL(
    './templates/core/functions/serializeParameter.hbs',
    import.meta.url,
  ).href,
  'core/functions/getUrl': new URL(
    './templates/core/functions/getUrl.hbs',
    import.meta.url,
  ).href,
  'core/functions/getSecurityAuth': new URL(
    './templates/core/functions/getSecurityAuth.hbs',
    import.meta.url,
  ).href,
  'core/functions/isBlob': new URL(
    './templates/core/functions/isBlob.hbs',
    import.meta.url,
  ).href,
  'core/functions/isFormData': new URL(
    './templates/core/functions/isFormData.hbs',
    import.meta.url,
  ).href,
  'core/functions/isString': new URL(
    './templates/core/functions/isString.hbs',
    import.meta.url,
  ).href,
  'core/functions/isStringWithValue': new URL(
    './templates/core/functions/isStringWithValue.hbs',
    import.meta.url,
  ).href,
  'core/functions/isSuccess': new URL(
    './templates/core/functions/isSuccess.hbs',
    import.meta.url,
  ).href,
  'core/functions/resolve': new URL(
    './templates/core/functions/resolve.hbs',
    import.meta.url,
  ).href,
  'core/HttpRequest': new URL(
    './templates/core/HttpRequest.hbs',
    import.meta.url,
  ).href,
  'core/OpenAPI': new URL('./templates/core/OpenAPI.hbs', import.meta.url).href,
  'core/request': new URL('./templates/core/request.hbs', import.meta.url).href,
  'core/xhr/getHeaders': new URL(
    './templates/core/xhr/getHeaders.hbs',
    import.meta.url,
  ).href,
  'core/xhr/getRequestBody': new URL(
    './templates/core/xhr/getRequestBody.hbs',
    import.meta.url,
  ).href,
  'core/xhr/getResponseBody': new URL(
    './templates/core/xhr/getResponseBody.hbs',
    import.meta.url,
  ).href,
  'core/xhr/getResponseHeader': new URL(
    './templates/core/xhr/getResponseHeader.hbs',
    import.meta.url,
  ).href,
  'core/xhr/request': new URL(
    './templates/core/xhr/request.hbs',
    import.meta.url,
  ).href,
  'core/xhr/sendRequest': new URL(
    './templates/core/xhr/sendRequest.hbs',
    import.meta.url,
  ).href,
})

/** Package version and resolved source location identify one immutable source pack within a Layer. */
export const typescriptTemplateSourceIdentity = `${metadata.name}@${metadata.version}:${currentDirectory}`

/**
 * Typescript template pack used by template registration.
 */
export const typescriptTemplatePack: TemplatePack = {
  clients: ['angular', 'axios', 'fetch', 'xhr'],
  language: 'typescript',
  register: registerHandlebarTemplates,
}
