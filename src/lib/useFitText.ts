import { useLayoutEffect, useRef } from 'react'

const STEP_PX = 0.5

/**
 * Shrinks an element's text from `max` until it fits its width in `lines`
 * lines, stopping at `min`. The element needs a width of its own (not one that
 * comes from its text) and a unitless line-height.
 */
export function useFitText<T extends HTMLElement>(
  text: string,
  { max, min, lines = 1 }: { max: number; min: number; lines?: number },
) {
  const ref = useRef<T>(null)

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return

    const fit = () => {
      const style = getComputedStyle(el)
      const lineRatio = parseFloat(style.lineHeight) / parseFloat(style.fontSize)
      let size = max
      el.style.fontSize = `${size}px`
      const overflows = () =>
        el.scrollWidth > el.clientWidth || Math.round(el.offsetHeight / (size * lineRatio)) > lines
      while (size > min && overflows()) {
        size -= STEP_PX
        el.style.fontSize = `${size}px`
      }
    }

    fit()
    // Shrinking changes the height, so only a new width calls for another fit
    let width = el.clientWidth
    const observer = new ResizeObserver(() => {
      if (el.clientWidth === width) return
      width = el.clientWidth
      fit()
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [text, max, min, lines])

  return ref
}
