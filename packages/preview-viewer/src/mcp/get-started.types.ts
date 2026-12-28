/** Types for `get-started.tsx`. */
import type { ReactNode } from 'react'

/** One numbered step. */
export type Step = {
  readonly title: string
  readonly text: ReactNode
  readonly code: string
  readonly codeTitle: string
  readonly language: 'bash' | 'json'
}
