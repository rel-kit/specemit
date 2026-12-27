/**
 * The landing footer: what Specemit is in one paragraph, a "Run it" card with
 * the copyable install-and-run command, and grouped links. The guide link
 * renders only when `guideUrl` is set (`NEXT_PUBLIC_GUIDE_URL`, read once by
 * the page through `guide-link.ts`). Every other link is an anchor on this
 * page.
 */
import { SpecemitMark } from '../specemit-mark'
import { cliCommands } from './cli-commands'
import { CommandLine } from './command-line'

type FooterLink = { href: string; label: string }

type LandingFooterProps = {
  /** Absolute guide URL, or `undefined` to leave guide links out. */
  guideUrl?: string | undefined
}

/**
 * The footer's link groups for the guide address.
 * @param props - The guide address.
 * @returns Groups with at least one link each.
 */
const linkGroups = ({ guideUrl }: LandingFooterProps) =>
  [
    {
      label: 'Product',
      links: [
        { href: '#outputs', label: 'Outputs' },
        { href: '#workflow', label: 'Workflow' },
        { href: '#preview', label: 'Preview' },
      ],
    },
    {
      label: 'Learn',
      links: [
        ...(guideUrl ? [{ href: guideUrl, label: 'Developer guide' }] : []),
        { href: '#comparison', label: 'Compare' },
        { href: '#faq', label: 'FAQ' },
      ],
    },
  ] satisfies ReadonlyArray<{ label: string; links: ReadonlyArray<FooterLink> }>

const linkClass =
  'inline-flex min-h-10 items-center rounded-sm text-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'

export const LandingFooter = ({ guideUrl }: LandingFooterProps) => (
  <footer className="mx-auto w-full max-w-[1110px] border-x border-t border-border bg-background">
    <div className="grid gap-8 px-5 py-8 md:px-6 md:py-10">
      <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,22rem)] md:items-start">
        <div className="grid max-w-xl gap-4">
          <a
            className="flex w-fit items-center gap-3 rounded-sm text-sm font-semibold text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            href="/"
          >
            <SpecemitMark className="h-10 w-14" />
            <span>Specemit</span>
          </a>
          <p className="max-w-lg text-base leading-7 text-muted-foreground">
            A command-line tool that turns an OpenAPI spec into a TypeScript
            SDK, Blume docs, a Scalar reference, a Postman collection and an MCP
            server, written to a folder you commit.
          </p>
        </div>

        <div className="grid gap-3 border border-border bg-muted p-4">
          <span className="text-xs font-bold uppercase text-foreground">
            Run it
          </span>
          <CommandLine command={cliCommands.start} />
        </div>
      </div>

      <nav
        className="grid gap-6 border-y border-border py-6 sm:grid-cols-2"
        aria-label="Footer"
      >
        {linkGroups({ guideUrl }).map((group) => (
          <div className="grid content-start gap-2" key={group.label}>
            <h2 className="text-xs font-bold uppercase text-foreground">
              {group.label}
            </h2>
            <ul className="grid gap-1">
              {group.links.map((link) => (
                <li key={link.href}>
                  <a className={linkClass} href={link.href}>
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>

      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 text-xs font-medium uppercase text-muted-foreground">
        <span>OpenAPI 3.0 / 3.1 · Swagger 2.0 · Postman v2.x</span>
        <span>Node.js 22.19+ · Bun 1.3.10+</span>
        <span>SDK · Docs · Scalar · Postman · MCP</span>
      </div>
    </div>
  </footer>
)
