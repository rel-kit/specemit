/**
 * Turns off type checking inside generated SDK files. Apps in a monorepo check
 * the SDK's source with their own compiler options, which it may not follow
 * (`noUnusedLocals`, `erasableSyntaxOnly`). With this line the files still
 * provide their types, so a wrong call in the app stays an error. Callers apply
 * it last, after formatting and after their own check of the files. Pure.
 */
import type { GeneratedSdkArtifactInput } from './artifacts'

/** The comment TypeScript looks for before the first statement. */
const directive = '// @ts-nocheck\n'

/**
 * Add `// @ts-nocheck` to a generated file.
 * @param options - Generated file.
 * @returns The file's text with the comment as its first line, once; files that are not TypeScript are unchanged.
 */
export const skipTypeCheck = ({
  path,
  content,
}: Pick<GeneratedSdkArtifactInput, 'path' | 'content'>): string =>
  path.endsWith('.ts') && !content.startsWith(directive)
    ? `${directive}${content}`
    : content
