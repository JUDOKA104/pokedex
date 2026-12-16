import { type ReactNode, useRef } from 'react'
import { useScrollEdges } from '@/shared/lib/useScrollEdges'
import './scroll-region.css'

/**
 * A table wider than a phone scrolls sideways: the region takes the focus, so that the arrow keys scroll
 * it too, and carries the name of its section. Its right edge fades while there is more to see.
 */
export function ScrollRegion({
  labelledBy,
  children,
}: {
  labelledBy: string
  children: ReactNode
}) {
  const region = useRef<HTMLDivElement>(null)
  useScrollEdges(region)

  return (
    <div
      className="scroll-region"
      role="region"
      aria-labelledby={labelledBy}
      tabIndex={0}
      ref={region}
    >
      {children}
    </div>
  )
}
