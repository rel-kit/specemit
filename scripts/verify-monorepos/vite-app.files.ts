/**
 * A Vite app with the TypeScript settings of Vite's own template. Two of them,
 * `noUnusedLocals` and `erasableSyntaxOnly`, reject ordinary generated code
 * when an app checks a package's source with its own rules.
 */
import type { ProjectFiles } from './project.types'

/** Files of `apps/site`. */
export const viteAppFiles: ProjectFiles = {
  'apps/site/package.json': JSON.stringify({
    name: 'site',
    private: true,
    type: 'module',
    scripts: { 'check-types': 'tsc --noEmit', build: 'tsc && vite build' },
    devDependencies: { typescript: '5.9.3', vite: '8.4.6' },
  }),
  'apps/site/tsconfig.json': JSON.stringify({
    compilerOptions: {
      target: 'ES2023',
      module: 'ESNext',
      lib: ['ES2023', 'DOM', 'DOM.Iterable'],
      types: ['vite/client'],
      skipLibCheck: true,
      moduleResolution: 'bundler',
      allowImportingTsExtensions: true,
      verbatimModuleSyntax: true,
      moduleDetection: 'force',
      noEmit: true,
      strict: true,
      noUnusedLocals: true,
      noUnusedParameters: true,
      erasableSyntaxOnly: true,
      noFallthroughCasesInSwitch: true,
      noUncheckedSideEffectImports: true,
    },
    include: ['src'],
  }),
  'apps/site/index.html': `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <title>site</title>
  </head>
  <body>
    <script type="module" src="/src/main.ts"></script>
  </body>
</html>
`,
  'apps/site/src/main.ts': "document.title = 'ready'\n",
}
