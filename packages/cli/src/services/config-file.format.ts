/**
 * Lays out a configuration file the way the repository's own Prettier check
 * expects. Generated packages use specemit's fixed options instead, because
 * they bring their own `.prettierrc`; this file lies among the user's files.
 */
import * as Effect from 'effect/Effect'
import { format, resolveConfig } from 'prettier'

/**
 * Format a file with the Prettier configuration that applies to its path.
 * @param file - Absolute path the text is written to; it also selects the parser.
 * @param text - Rendered configuration.
 * @returns The formatted text, with Prettier's defaults when the repository sets no options; `text` itself when the configuration or one of its plugins cannot be loaded. Never fails.
 */
export const formatLikeRepository = Effect.fn('ConfigFile.format')(
  (file: string, text: string) =>
    Effect.tryPromise(async () => {
      const options = await resolveConfig(file, {
        editorconfig: true,
        useCache: false,
      })
      return format(text, { ...options, filepath: file })
    }).pipe(Effect.orElseSucceed(() => text)),
)
