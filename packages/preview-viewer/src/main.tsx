/** Starts the viewer. */
import { createRoot } from 'react-dom/client'
import { App } from './app'
import type { PreviewData } from './preview-data.types'
import './styles.css'

/**
 * Fetch the composed output.
 * @returns The data; rejects with the server's explanation when it cannot compose it.
 */
const load = async (): Promise<PreviewData> => {
  const response = await fetch('./preview-data.json').catch(() => {
    throw new Error(
      'The preview server is not answering. Start it again with `specemit preview`, then reload this page.',
    )
  })
  if (!response.ok) throw new Error(await response.text())
  return response.json()
}

/** The element `index.html` provides for the viewer. */
const root = document.getElementById('app')
if (root) createRoot(root).render(<App load={load} />)
