/**
 * Stands in for `shiki` in the viewer build (see the alias in
 * `vite.config.ts`): the same `createHighlighter`, with only the languages and
 * themes generated pages use. The full package would add about 9 MB of
 * grammars to the published CLI.
 */
import { createBundledHighlighter } from 'shiki/core'
import { createJavaScriptRegexEngine } from 'shiki/engine/javascript'

/** Creates a highlighter over the bundled languages, loading each on first use. */
export const createHighlighter = createBundledHighlighter({
  langs: {
    bash: () => import('shiki/langs/bash.mjs'),
    javascript: () => import('shiki/langs/javascript.mjs'),
    json: () => import('shiki/langs/json.mjs'),
    markdown: () => import('shiki/langs/markdown.mjs'),
    tsx: () => import('shiki/langs/tsx.mjs'),
    typescript: () => import('shiki/langs/typescript.mjs'),
    yaml: () => import('shiki/langs/yaml.mjs'),
  },
  themes: {
    'github-dark': () => import('shiki/themes/github-dark.mjs'),
    'github-light': () => import('shiki/themes/github-light.mjs'),
  },
  engine: () => createJavaScriptRegexEngine(),
})
