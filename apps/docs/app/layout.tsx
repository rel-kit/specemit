import type { Metadata, Viewport } from 'next'
import type { ReactNode } from 'react'
import { IBM_Plex_Sans } from 'next/font/google'
import localFont from 'next/font/local'

import './globals.css'
import { themeScript } from './components/landing/theme-switch/theme-script'
import { siteDescription, siteTitle } from './site-copy'
import { Clarity } from '../tools/clarity'

const sans = IBM_Plex_Sans({
  subsets: ['latin'],
  variable: '--font-plex-sans',
})

// Monaspace Neon, cut down to Latin for the web; see fonts/LICENSE.txt.
const mono = localFont({
  src: './fonts/specemit-mono.woff2',
  weight: '200 800',
  adjustFontFallback: false,
  fallback: ['ui-monospace', 'monospace'],
  variable: '--font-code',
})

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ??
  (process.env.VERCEL_URL
    ? `https://${process.env.VERCEL_URL}`
    : 'https://www.specemit.dev')

// The preview image and its alt text come from `opengraph-image.png` and
// `opengraph-image.alt.txt` beside this file.
export const metadata: Metadata = {
  alternates: {
    canonical: '/',
  },
  applicationName: 'Specemit',
  description: siteDescription,
  manifest: '/manifest.webmanifest',
  metadataBase: new URL(siteUrl),
  openGraph: {
    description: siteDescription,
    siteName: 'Specemit',
    title: siteTitle,
    type: 'website',
    url: '/',
  },
  title: {
    default: siteTitle,
    template: '%s | Specemit',
  },
  twitter: {
    card: 'summary_large_image',
    description: siteDescription,
    title: siteTitle,
  },
}

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#0a0a0a' },
  ],
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      className={`${sans.variable} ${mono.variable}`}
      lang="en"
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="m-0 bg-background font-sans text-foreground antialiased">
        <Clarity />
        {children}
      </body>
    </html>
  )
}
