'use client'

/**
 * The end of the headline: types each output in turn. Screen readers get all
 * of them once; with reduced motion the first word stays. The words stop while
 * the reader has paused the page's motion.
 */
import { useEffect, useState } from 'react'
import { useMotionPaused } from '../motion/motion-boundary'

const words = ['an SDK.', 'docs.', 'an MCP server.', 'Scalar.', 'Postman.']

const holdMs = 1800
const typeMs = 70
const eraseMs = 35

export const RotatingWord = () => {
  const paused = useMotionPaused()
  const [{ index, length, erasing }, setState] = useState({
    index: 0,
    length: words[0]?.length ?? 0,
    erasing: true,
  })
  const word = words[index] ?? ''

  useEffect(() => {
    if (
      paused ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return
    }
    const full = length === word.length
    const delay = erasing ? (full ? holdMs : eraseMs) : typeMs
    const timer = setTimeout(() => {
      if (erasing && length === 0) {
        setState({
          index: (index + 1) % words.length,
          length: 1,
          erasing: false,
        })
      } else {
        const next = length + (erasing ? -1 : 1)
        setState({
          index,
          length: next,
          erasing: erasing || next >= word.length,
        })
      }
    }, delay)
    return () => clearTimeout(timer)
  }, [paused, index, length, erasing, word.length])

  return (
    <>
      <span className="sr-only">
        an SDK, docs, an MCP server, a Scalar reference and a Postman
        collection.
      </span>
      <span
        aria-hidden="true"
        className="mt-2 block min-h-[1.08em] whitespace-nowrap text-muted-foreground"
      >
        {paused ? word : word.slice(0, length)}
        <span className="ml-1 inline-block h-[0.8em] w-[3px] translate-y-[0.06em] bg-primary motion-reduce:hidden" />
      </span>
    </>
  )
}
