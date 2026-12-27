/**
 * The pure half of the guide coverage check: given the CLI surface and the
 * guide's pages, list every command or option no page explains. It does no I/O,
 * so a spec can hand it doctored copies of the pages and a grown command list
 * to prove it fails. `guide-coverage.ts` supplies the real surface and pages.
 */
import type {
  CliSurface,
  CommandEntry,
  CoverageGap,
  GuidePage,
} from './guide-coverage.types'

/**
 * Whether a page types an option as a whole word (so `--tag` does not match `--tags`).
 * @param text - Page text.
 * @param option - Spelling such as `--tag` or `-t`.
 * @returns `true` when the page contains the spelling.
 */
const mentionsOption = (text: string, option: string): boolean =>
  new RegExp(
    `(?<![\\w-])${option.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\w-])`,
  ).test(text)

/**
 * Whether a page shows the command being run, such as `specemit postman sync`.
 * A command that has subcommands is not matched by a mention of one of them.
 * @param text - Page text.
 * @param entry - The command to look for.
 * @returns `true` when the page contains `specemit <path>` as a whole phrase.
 */
const mentionsCommand = (text: string, entry: CommandEntry): boolean => {
  const phrase = ['specemit', ...entry.path].join('\\s+')
  const notChild = entry.children.length
    ? `(?!\\s+(?:${entry.children.join('|')})(?![\\w-]))`
    : ''
  return new RegExp(`${phrase}(?![\\w-])${notChild}`).test(text)
}

/**
 * Find every command and option the guide does not explain.
 *
 * A command needs a page that shows it being run. A command's own option needs
 * a page that shows both the command and the option, so it is explained where
 * the command is. A shared option (`--json`, `-o`, `--help`) needs any page.
 * @param surface - The CLI's commands and shared options.
 * @param pages - The guide's pages.
 * @returns The gaps; empty when the guide covers the whole surface.
 */
export const findGaps = (
  surface: CliSurface,
  pages: ReadonlyArray<GuidePage>,
): ReadonlyArray<CoverageGap> => {
  const gaps: Array<CoverageGap> = []
  for (const option of surface.sharedOptions)
    if (!pages.some((page) => mentionsOption(page.text, option)))
      gaps.push({
        kind: 'option',
        subject: option,
        detail: `no guide page mentions the shared option ${option}`,
      })
  for (const entry of surface.commands) {
    const name = ['specemit', ...entry.path].join(' ')
    const owners = pages.filter((page) => mentionsCommand(page.text, entry))
    if (owners.length === 0)
      gaps.push({
        kind: 'command',
        subject: name,
        detail: `no guide page shows ${name} being run`,
      })
    for (const option of entry.options)
      if (!owners.some((page) => mentionsOption(page.text, option)))
        gaps.push({
          kind: 'option',
          subject: `${name} ${option}`,
          detail: `no guide page that shows ${name} also explains ${option}`,
        })
  }
  return gaps
}
