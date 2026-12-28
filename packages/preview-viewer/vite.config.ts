/**
 * Builds the preview viewer into `dist/` as static files. The CLI build copies
 * that folder to `packages/cli/dist/assets/preview` and `specemit preview`
 * serves it. Asset URLs are relative, so a site written with `--build` works
 * from any folder of a file server. `shiki` is replaced by a bundle with only
 * the languages generated pages use, which keeps the published CLI small. The
 * licences of everything bundled go to `licenses.md` and `font-licenses.txt`
 * beside the page.
 */
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { defineConfig, type Plugin } from 'vite'

const { resolve } = createRequire(import.meta.url)

/** Writes the licences of the bundled fonts, which Vite's own list leaves out. */
const fontLicenses: Plugin = {
  name: 'specemit-font-licenses',
  generateBundle() {
    const source = ['geist', 'jetbrains-mono']
      .map((font) => `@fontsource-variable/${font}`)
      .map((name) => `${name}\n\n${readFileSync(resolve(`${name}/LICENSE`))}`)
      .join('\n\n')
    this.emitFile({ type: 'asset', fileName: 'font-licenses.txt', source })
  },
}

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss(), fontLicenses],
  resolve: {
    alias: [
      {
        find: /^shiki$/,
        replacement: fileURLToPath(
          new URL('./src/markdown/shiki-bundle.ts', import.meta.url),
        ),
      },
    ],
  },
  build: {
    chunkSizeWarningLimit: 1500,
    license: { fileName: 'licenses.md' },
  },
})
