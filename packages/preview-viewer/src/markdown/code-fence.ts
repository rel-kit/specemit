/**
 * Reads the info string of a code fence (language and title) and names
 * languages for the code block header. Pure and total.
 */
import type { BundledLanguage } from 'shiki'

/** Fence languages and the bundled grammar that highlights each. */
const grammars: Readonly<Record<string, BundledLanguage>> = {
  bash: 'bash',
  javascript: 'javascript',
  js: 'javascript',
  json: 'json',
  markdown: 'markdown',
  md: 'markdown',
  sh: 'bash',
  shell: 'bash',
  ts: 'typescript',
  tsx: 'tsx',
  typescript: 'typescript',
  yaml: 'yaml',
  yml: 'yaml',
}

/** Short labels shown in the code block's icon. */
const icons: Readonly<Record<string, string>> = {
  bash: '$',
  javascript: 'JS',
  json: '{}',
  tsx: 'TSX',
  typescript: 'TS',
}

/**
 * The grammar for a fence language.
 * @param language - Language from the fence.
 * @returns A bundled grammar; Markdown when the language is missing or unknown.
 */
export const fenceGrammar = (language: string | undefined): BundledLanguage =>
  grammars[language?.toLowerCase() ?? ''] ?? 'markdown'

/**
 * The label of a code block's icon.
 * @param language - Language from the fence.
 * @returns One to three characters.
 */
export const fenceIcon = (language: string | undefined): string => {
  const grammar = fenceGrammar(language)
  return icons[grammar] ?? grammar.slice(0, 3).toUpperCase()
}

/**
 * The header text of a code block without a title.
 * @param language - Language from the fence.
 * @returns The language name.
 */
export const fenceTitle = (language: string | undefined): string =>
  language ? language.replace(/^tsx?$/, 'TypeScript') : 'Code'

/**
 * Parse a fence's info string, such as `ts title="SDK usage"`.
 * @param info - Text after the opening backticks.
 * @returns The language and title, if given.
 */
export const parseFenceInfo = (
  info: string,
): {
  readonly language: string | undefined
  readonly title: string | undefined
} => {
  const [first = ''] = info.trim().split(/\s+/, 1)
  const language = first && !first.includes('=') ? first : undefined
  const title = /(?:^|\s)title=(?:"([^"]*)"|'([^']*)'|(\S+))/.exec(info)
  return { language, title: title?.[1] ?? title?.[2] ?? title?.[3] }
}
