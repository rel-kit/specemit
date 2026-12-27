'use client'

import Script from 'next/script'
import { createElement } from 'react'

const defaultProjectId = 'ygtd4iautp'
const configuredProjectId = process.env.NEXT_PUBLIC_CLARITY_PROJECT_ID?.trim()
const projectId =
  configuredProjectId && /^[A-Za-z0-9_-]{1,100}$/.test(configuredProjectId)
    ? configuredProjectId
    : defaultProjectId

/**
 * Microsoft Clarity page analytics for the landing page. The landing page
 * sends no custom events (the hosted upload, SDK and MCP events left with the
 * hosted flow), so this only loads the tag.
 */
export const Clarity = () =>
  createElement(Script, {
    id: 'microsoft-clarity',
    strategy: 'afterInteractive',
    children: `(function(c,l,a,r,i,t,y){c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y)})(window,document,"clarity","script",${JSON.stringify(projectId)});`,
  })
