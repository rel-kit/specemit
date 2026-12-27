'use client'

/**
 * The timeline's line: one SVG path through the centre of every step label,
 * measured from the labels themselves so it stays exact at any width. A green
 * path draws over it, and each node fills, as the reader scrolls. With
 * reduced motion the line is simply complete.
 */
import type { ReactNode } from 'react'
import { useEffect, useRef, useState } from 'react'

const x = 12
const radius = 5

export const Rail = ({ children }: { children: ReactNode }) => {
  const list = useRef<HTMLOListElement>(null)
  const progress = useRef<SVGPathElement>(null)
  const head = useRef<SVGCircleElement>(null)
  const [nodes, setNodes] = useState<ReadonlyArray<number>>([])
  const [reached, setReached] = useState(0)

  useEffect(() => {
    const element = list.current
    if (!element) return
    const measure = () => {
      const top = element.getBoundingClientRect().top
      setNodes(
        [...element.querySelectorAll('[data-step]')].map((label) => {
          const box = label.getBoundingClientRect()
          return Math.round(box.top - top + box.height / 2)
        }),
      )
    }
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  const first = nodes[0] ?? 0
  const last = nodes.at(-1) ?? 0

  useEffect(() => {
    const element = list.current
    if (!element || last <= first) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
    let frame = 0
    const draw = () => {
      frame = 0
      const line = reduced.matches
        ? last
        : window.innerHeight * 0.6 - element.getBoundingClientRect().top
      const tip = Math.min(last, Math.max(first, line))
      const done = (tip - first) / (last - first)
      if (progress.current) {
        progress.current.style.strokeDashoffset = String(1 - done)
      }
      head.current?.setAttribute('cy', String(tip))
      head.current?.setAttribute('opacity', done > 0 && done < 1 ? '1' : '0')
      setReached(nodes.filter((node) => node <= line).length)
    }
    const schedule = () => {
      frame ||= requestAnimationFrame(draw)
    }
    draw()
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule)
    reduced.addEventListener('change', schedule)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
      reduced.removeEventListener('change', schedule)
    }
  }, [nodes, first, last])

  const path = `M${x} ${first}V${last}`
  return (
    <ol ref={list} className="velora-release-rail">
      {nodes.length > 0 ? (
        <svg
          aria-hidden="true"
          focusable="false"
          width={x * 2}
          height={last + 16}
          className="pointer-events-none absolute left-0 top-0 overflow-visible"
          fill="none"
          strokeWidth="2"
        >
          <path d={path} className="stroke-border" />
          <path
            ref={progress}
            d={path}
            pathLength="1"
            className="stroke-primary"
            strokeDasharray="1"
            strokeDashoffset="1"
          />
          <circle
            ref={head}
            cx={x}
            cy={first}
            r="3"
            opacity="0"
            className="fill-primary"
          />
          {nodes.map((node, index) => (
            <circle
              key={index}
              cx={x}
              cy={node}
              r={radius}
              className={`transition-colors duration-300 motion-reduce:transition-none ${index < reached ? 'fill-primary stroke-primary' : 'fill-background stroke-foreground/40'}`}
            />
          ))}
        </svg>
      ) : null}
      {children}
    </ol>
  )
}
