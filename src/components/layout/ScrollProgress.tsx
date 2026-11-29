import { useEffect, useRef } from 'react'
import { useReducedMotion } from '@/hooks/useReducedMotion'

export function ScrollProgress() {
  const barRef = useRef<HTMLDivElement>(null)
  const prefersReducedMotion = useReducedMotion()

  useEffect(() => {
    const bar = barRef.current
    if (!bar) return

    const supportsScrollTimeline =
      typeof CSS !== 'undefined' &&
      typeof CSS.supports === 'function' &&
      CSS.supports('animation-timeline', 'scroll()')

    // When native CSS scroll-timeline runs (and reduced motion is off), CSS drives the bar on the compositor.
    if (supportsScrollTimeline && !prefersReducedMotion) {
      bar.style.transform = ''
      return
    }

    const updateProgress = () => {
      const scrollable = document.documentElement.scrollHeight - window.innerHeight
      const ratio = scrollable > 0 ? Math.min(1, Math.max(0, window.scrollY / scrollable)) : 0
      bar.style.transform = `scaleX(${ratio})`
    }

    updateProgress()
    window.addEventListener('scroll', updateProgress, { passive: true })
    window.addEventListener('resize', updateProgress, { passive: true })

    return () => {
      window.removeEventListener('scroll', updateProgress)
      window.removeEventListener('resize', updateProgress)
    }
  }, [prefersReducedMotion])

  return (
    <div aria-hidden="true" className="h-[2px] w-full bg-line/70 overflow-hidden">
      <div ref={barRef} className="scroll-progress-bar h-full w-full bg-risk" />
    </div>
  )
}
