import { toTypeScriptLiteral } from '../sdkUsageSnippet'
import type { SdkSetupOptions } from './sdkSetup.types'

/**
 * Render client initialization with its transport's required capabilities.
 * @param options - Default-import name, transport and existing serializable configuration.
 * @returns Source text; Angular includes inject(HttpClient) setup, while other targets retain their exact existing bytes.
 * @remarks This pure leaf runs inside the documentation workflow. The Angular consumer must execute the example in an injection context.
 */
export const createSdkInitialization = ({
  clientName,
  className,
  configuration,
}: SdkSetupOptions): string => {
  const literal = toTypeScriptLiteral(configuration)
  if (clientName !== 'angular')
    return `const sdk = new ${className}(${literal});`
  const angularLiteral =
    literal === '{}'
      ? '{ httpClient }'
      : literal.replace(/^\{\n/, '{\n  httpClient,\n')
  return [
    "import { inject } from '@angular/core';",
    "import { HttpClient } from '@angular/common/http';",
    '',
    '// Initialize inside an Angular injection context.',
    'const httpClient = inject(HttpClient);',
    `const sdk = new ${className}(${angularLiteral});`,
  ].join('\n')
}
