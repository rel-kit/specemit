/**
 * The files of a test project: a Node app bundled with Rolldown, a small
 * package, and for one kind a Vite app. `sdkCalls` is what the apps contain
 * after the setup, when they can import the SDK by its package name. Versions
 * are pinned, and no tool but Nx has an install script, so pnpm's refusal of
 * such scripts can only come from the packages Specemit generates.
 */
import type { MonorepoKind } from './kinds.types'
import type { ProjectFiles } from './project.types'
import { viteAppFiles } from './vite-app.files'

/** TypeScript of every package, and what the generated ones must copy. */
export const typescript = '5.9.3'

/** Version of the project's packages; Yarn 1 ignores a package without one. */
const version = '0.0.0'

/** Specification the setup reads, at the project root. */
export const specification = 'openapi.json'

/** Compiler options of the Node app. */
const nodeTsconfig = {
  compilerOptions: {
    target: 'ES2022',
    module: 'ESNext',
    moduleResolution: 'bundler',
    strict: true,
    noUnusedLocals: true,
    noUncheckedIndexedAccess: true,
    exactOptionalPropertyTypes: true,
    skipLibCheck: true,
    noEmit: true,
    types: ['node'],
  },
  include: ['src'],
}

/**
 * The root `package.json`.
 * @param kind - Kind of monorepo.
 * @returns Its value.
 */
const rootManifest = (kind: MonorepoKind) => ({
  name: '@acme/root',
  private: true,
  packageManager: kind.manager.version,
  ...(kind.manager.command === 'pnpm'
    ? {}
    : { workspaces: ['apps/*', 'packages/*'] }),
  scripts: {
    lint: kind.runTask('lint'),
    'check-types': kind.runTask('check-types'),
    build: kind.runTask('build'),
    'format:check': 'prettier --check .',
  },
  devDependencies: { prettier: '3.6.2', ...kind.tools },
  prettier: { semi: false, singleQuote: true },
})

/**
 * Build the files of a project before the setup.
 * @param kind - Kind of monorepo.
 * @returns Contents by path, not yet formatted.
 */
export const projectFiles = (kind: MonorepoKind): ProjectFiles => ({
  'package.json': JSON.stringify(rootManifest(kind)),
  '.prettierignore': `dist\n.nx\n.turbo\n.yarn\n${specification}\n${kind.manager.lockfile}\n`,
  'apps/web/package.json': JSON.stringify({
    name: 'web',
    version,
    private: true,
    type: 'module',
    scripts: {
      lint: 'oxlint --deny-warnings src',
      'check-types': 'tsc --noEmit',
      build: 'rolldown src/index.ts --platform node --file dist/index.mjs',
    },
    devDependencies: {
      '@types/node': '22.19.1',
      oxlint: '1.70.0',
      rolldown: '1.1.0',
      typescript,
    },
  }),
  'apps/web/tsconfig.json': JSON.stringify(nodeTsconfig),
  'apps/web/src/index.ts': "console.log('ready')\n",
  'packages/ui/package.json': JSON.stringify({
    name: '@acme/ui',
    version,
    private: true,
    type: 'module',
    exports: './src/index.ts',
    scripts: {
      lint: 'oxlint --deny-warnings src',
      'check-types': 'tsc --noEmit',
      build: 'rolldown src/index.ts --file dist/index.mjs',
    },
    devDependencies: { oxlint: '1.70.0', rolldown: '1.1.0', typescript },
  }),
  'packages/ui/tsconfig.json': JSON.stringify({
    compilerOptions: {
      ...nodeTsconfig.compilerOptions,
      types: [],
    },
    include: ['src'],
  }),
  'packages/ui/src/index.ts': "export const label = 'ui'\n",
  ...kind.files,
  ...(kind.viteApp ? viteAppFiles : {}),
})

/** Path and method of the one call each client makes, as the server sees it. */
export const expectedCall = 'GET /pet/7'

/** Body the local server answers with. */
export const petReply = { id: 7, name: 'Rex', photoUrls: [] }

/**
 * Sources that use the SDK, written once the setup has added it.
 * @param kind - Kind of monorepo.
 * @returns Contents by path.
 */
export const sdkCalls = (kind: MonorepoKind): ProjectFiles => ({
  'apps/web/src/index.ts': `import SDK from '@acme/petstore'

const sdk = new SDK({ baseUrl: process.env['API_URL'] ?? '' })
const pet = await sdk.pet.getPetById({ petId: 7 })
console.log(JSON.stringify(pet))
`,
  ...(kind.viteApp
    ? {
        'apps/site/src/main.ts': `import SDK from '@acme/petstore'

const sdk = new SDK({ baseUrl: 'http://127.0.0.1' })
const pet = await sdk.pet.getPetById({ petId: 7 })
document.title = pet.name
`,
      }
    : {}),
})
