import { typescriptTemplatePack } from '@specemit/sdk-generator-templates'
import type Handlebars from 'handlebars'
import { createRequire } from 'node:module'

/**
 * Template require used by SDK generation.
 */
const templateRequire = createRequire(
  import.meta.resolve('@specemit/sdk-generator-templates'),
)

/**
 * Template handlebars used by SDK generation.
 */
const templateHandlebars: typeof Handlebars = templateRequire('handlebars')
import { describe, expect, it } from 'vitest'

import {
  registerHandlebarHelpers,
  registerHandlebarTemplates,
} from '../handlebars'

describe('registerHandlebarHelpers', () => {
  it('should register the helpers', () => {
    registerHandlebarHelpers({ serviceNamePattern: '{{name}}Service' })
    const helpers = Object.keys(templateHandlebars.helpers)
    expect(helpers).toContain('camelCase')
    expect(helpers).toContain('equals')
    expect(helpers).toContain('ifdef')
    expect(helpers).toContain('notEquals')
    expect(helpers).toContain('transformServiceName')
  })
})

describe('registerHandlebarTemplates', () => {
  it('should return correct templates', () => {
    const templates = registerHandlebarTemplates({
      serviceNamePattern: '{{name}}Service',
    })
    expect(templates.core.settings).toBeDefined()
    expect(templates.core.apiError).toBeDefined()
    expect(templates.core.apiRequestOptions).toBeDefined()
    expect(templates.core.apiResult).toBeDefined()
    expect(templates.core.request).toBeDefined()
  })
})

describe('typescriptTemplatePack', () => {
  it('describes the supported TypeScript clients', () => {
    expect(typescriptTemplatePack.language).toBe('typescript')
    expect(typescriptTemplatePack.clients).toEqual([
      'angular',
      'axios',
      'fetch',
      'xhr',
    ])
    expect(typeof typescriptTemplatePack.register).toBe('function')
  })
})
