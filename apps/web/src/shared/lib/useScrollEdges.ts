import { type RefObject, useEffect } from 'react'

/**
 * Marks a region that scrolls sideways with what it hides: data-more-start when some of it is out of view
 * on the left, data-more-end on the right. The styles fade that edge, which says that there is more.
 */
export function useScrollEdges(ref: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const element = ref.current
    if (!element) return
    const update = () => {
      const { scrollLeft, scrollWidth, clientWidth } = element
      element.toggleAttribute('data-more-start', scrollLeft > 1)
      element.toggleAttribute('data-more-end', scrollLeft + clientWidth < scrollWidth - 1)
    }
    update()
    element.addEventListener('scroll', update, { passive: true })
    // Its width, and the width of what it holds, change with the screen and the content.
    const observer = new ResizeObserver(update)
    observer.observe(element)
    for (const child of element.children) observer.observe(child)
    return () => {
      element.removeEventListener('scroll', update)
      observer.disconnect()
    }
  }, [ref])
}
