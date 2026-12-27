'use client'

/** Wordmark footer (`velora-footer-wordmark`) with Specemit's links and name. */
import { useRef } from 'react'
import { packageUrl, repositoryUrl } from '../landing-nav'
import { PageLine } from '../landing-shell'
import { SpecemitMark } from '../../specemit-mark'
import { useSectionSequence } from '../motion/use-section-sequence'
import { WORDMARK_DRAW_MS, wordmarkPhase } from './graphic'
import { gutter } from '../gutter'
import './styles.css'
import { useWordmarkSpotlight } from './use-wordmark-spotlight'

/** Section links are rooted, because the not-found page shows this footer too. */
const links = (guideUrl: string | undefined) => [
  { href: '/#quick-start', label: 'Quick start' },
  { href: '/#agents', label: 'Agents' },
  { href: '/#outputs', label: 'Outputs' },
  { href: '/#commands', label: 'Commands' },
  { href: '/#faq', label: 'FAQ' },
  ...(guideUrl ? [{ href: guideUrl, label: 'Developer guide' }] : []),
  { href: repositoryUrl, label: 'GitHub' },
  { href: packageUrl, label: 'npm' },
]

const Word = ({ className, fill }: { className: string; fill?: string }) => (
  <text
    className={className}
    x="12"
    y="88"
    fontSize="100"
    fill={fill ?? 'var(--background)'}
    paintOrder="stroke"
    strokeWidth="1.2"
  >
    Specemit
  </text>
)

const Wordmark = () => {
  const root = useRef<HTMLDivElement>(null)
  const svg = useRef<SVGSVGElement>(null)
  useWordmarkSpotlight(svg)
  useSectionSequence(
    root,
    (elapsed) =>
      svg.current?.style.setProperty(
        '--velora-wordmark-draw',
        String(wordmarkPhase(elapsed)),
      ),
    WORDMARK_DRAW_MS,
  )
  return (
    <div ref={root} className="velora-wordmark-artwork">
      <svg
        ref={svg}
        aria-hidden="true"
        focusable="false"
        viewBox="12 0 438 116"
        className="velora-wordmark-svg"
      >
        <defs>
          <radialGradient
            id="wordmark-spot"
            data-wordmark-spot=""
            cx="50%"
            cy="50%"
            r="28%"
          >
            <stop offset="0%" stopColor="var(--foreground)" />
            <stop
              offset="55%"
              stopColor="var(--foreground)"
              stopOpacity="0.6"
            />
            <stop offset="100%" stopColor="var(--foreground)" stopOpacity="0" />
          </radialGradient>
          <mask id="wordmark-mask" className="velora-wordmark-mask">
            <rect width="100%" height="100%" fill="url(#wordmark-spot)" />
          </mask>
        </defs>
        <rect width="720" height="116" fill="transparent" />
        <Word className="velora-wordmark-base" />
        <Word className="velora-wordmark-trace" />
        <g mask="url(#wordmark-mask)" className="velora-wordmark-reveal">
          <Word className="velora-wordmark-lit" fill="var(--primary)" />
        </g>
      </svg>
    </div>
  )
}

type FooterProps = {
  /** Absolute guide URL, or `undefined` to leave the guide link out. */
  guideUrl?: string | undefined
}

export const Footer = ({ guideUrl }: FooterProps) => (
  <footer className={`velora-wordmark-footer relative ${gutter}`}>
    <PageLine edge="top" />
    <div className="velora-wordmark-inner">
      <div className="velora-wordmark-main">
        <div className="velora-wordmark-copy">
          <span className="flex items-center gap-2 font-medium">
            <SpecemitMark className="h-6" />
            Specemit
          </span>
          <p className="velora-wordmark-statement">
            SDKs and docs from your OpenAPI spec.
          </p>
          <p className="velora-wordmark-blurb">MIT licensed.</p>
        </div>
        <nav aria-label="Footer">
          <ul className="velora-wordmark-reading-links">
            {links(guideUrl).map((link) => (
              <li key={link.href}>
                <a
                  href={link.href}
                  className="inline-flex min-h-11 items-center rounded-sm text-sm font-medium underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  {link.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </div>
      <Wordmark />
    </div>
  </footer>
)
