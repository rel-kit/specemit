import { readdir, readFile } from 'node:fs/promises'

import { describe, expect, test } from 'bun:test'

import {
  Alert,
  Badge,
  Button,
  Input,
  Label,
  Progress,
  ScrollArea,
  Separator,
  Tabs,
  Tooltip,
  UploadDropArea,
  buttonVariants,
  cn,
} from '@specemit/ui'
import {
  readWorkspacePackageJson,
  workspacePath,
} from '../helpers/workspace-package'

const publicComponentNames = async (): Promise<string[]> =>
  (await readdir(workspacePath('packages/ui/src/components')))
    // The hero header is an internal helper re-exported by the public hero section.
    .filter((file) => file.endsWith('.tsx') && file !== 'hero-header.tsx')
    .map((file) => file.replace(/\.tsx$/, ''))
    .sort()

describe('shared UI package exports', () => {
  test('exports shared button, styles, and utility surfaces', async () => {
    const packageJson = await readWorkspacePackageJson('packages/ui')

    expect(packageJson.exports).toMatchObject({
      '.': './src/index.ts',
      './alert': './src/components/alert.tsx',
      './badge': './src/components/badge.tsx',
      './button': './src/components/button.tsx',
      './components': './src/components/index.ts',
      './input': './src/components/input.tsx',
      './label': './src/components/label.tsx',
      './progress': './src/components/progress.tsx',
      './scroll-area': './src/components/scroll-area.tsx',
      './separator': './src/components/separator.tsx',
      './styles': './src/styles/globals.css',
      './tabs': './src/components/tabs.tsx',
      './tooltip': './src/components/tooltip.tsx',
      './upload': './src/components/upload.tsx',
    })
    expect(Alert).toBeDefined()
    expect(Badge).toBeDefined()
    expect(Button).toBeDefined()
    expect(Input).toBeDefined()
    expect(Label).toBeDefined()
    expect(Progress).toBeDefined()
    expect(ScrollArea).toBeDefined()
    expect(Separator).toBeDefined()
    expect(Tabs).toBeDefined()
    expect(Tooltip).toBeDefined()
    expect(UploadDropArea).toBeDefined()
    expect(typeof buttonVariants).toBe('function')
    expect(cn('base', false, 'active')).toBe('base active')
  })

  test('installed Shadcn inventory is reachable through public subpaths', async () => {
    const packageJson = await readWorkspacePackageJson('packages/ui')
    const exportsMap = packageJson.exports

    expect(typeof exportsMap).toBe('object')
    expect(exportsMap).not.toBeNull()

    for (const componentName of await publicComponentNames()) {
      expect(exportsMap).toMatchObject({
        [`./${componentName}`]: `./src/components/${componentName}.tsx`,
        [`./components/${componentName}`]: `./src/components/${componentName}.tsx`,
      })

      expect(await import(`@specemit/ui/${componentName}`)).toBeDefined()
      expect(
        await import(`@specemit/ui/components/${componentName}`),
      ).toBeDefined()
    }
  })

  test('docs app consumes shared UI through workspace exports', async () => {
    const [landingSource, componentsConfigSource, packageJsonSource] =
      await Promise.all([
        readFile(
          workspacePath(
            'apps/docs/app/components/landing/production-landing.tsx',
          ),
          'utf8',
        ),
        readFile(workspacePath('apps/docs/components.json'), 'utf8'),
        readFile(workspacePath('apps/docs/package.json'), 'utf8'),
      ])

    expect(packageJsonSource).toContain('"@specemit/ui": "workspace:*"')
    expect(landingSource).toContain("from '@specemit/ui/hero-section-1'")
    expect(landingSource).toContain('<HeroSection')
    expect(JSON.parse(componentsConfigSource)).toMatchObject({
      aliases: {
        components: '@specemit/ui/components',
        ui: '@specemit/ui',
        utils: '@specemit/ui/lib/utils',
      },
    })
  })
})
