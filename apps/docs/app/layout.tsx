import type { Metadata, Viewport } from 'next'
import type { ReactNode } from 'react'
import { Geist, JetBrains_Mono } from 'next/font/google'

import './globals.css'
import { Clarity } from '../tools/clarity'

const geist = Geist({
  subsets: ['latin'],
  variable: '--font-geist-sans',
})

const mono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-geist-mono',
})

const siteTitle = 'Generate SDKs, Docs & MCP Servers from OpenAPI | Specemit'
const siteDescription =
  'Turn OpenAPI, Swagger, or Postman contracts into TypeScript SDKs, editable docs, MCP servers, Postman collections, and Scalar API references.'
const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ??
  (process.env.VERCEL_URL
    ? `https://${process.env.VERCEL_URL}`
    : 'https://www.specemit.dev')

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
    images: [
      {
        alt: 'Specemit generated docs, SDK, API Reference, Scalar, MCP, and Postman previews',
        height: 630,
        url: '/opengraph-image.png',
        width: 1200,
      },
    ],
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
    images: ['/opengraph-image.png'],
    title: siteTitle,
  },
}

export const viewport: Viewport = {
  themeColor: '#ffffff',
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      className={`${geist.variable} ${mono.variable} scheme-light`}
      lang="en"
      suppressHydrationWarning
    >
      <body className="m-0 bg-background font-sans text-foreground antialiased">
        <Clarity />
        {children}
      </body>
    </html>
  )
}
