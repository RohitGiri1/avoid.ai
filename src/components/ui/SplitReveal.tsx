import { useEffect, useImperativeHandle, useRef, type ReactNode, type RefObject } from 'react'
import { useReducedMotion } from '@/hooks/useReducedMotion'
import { gsap, SplitText, useGSAP } from '@/lib/gsap'

export interface SplitRevealHandle {
  getTimeline: () => gsap.core.Timeline | null
  play: () => void
  revert: () => void
}

export interface SplitRevealProps {
  as?: 'h1' | 'h2' | 'h3' | 'p' | 'span' | 'div'
  id?: string
  text: string
  children?: ReactNode
  by?: 'words' | 'lines'
  delay?: number
  duration?: number
  stagger?: number
  trigger?: 'mount' | 'manual'
  className?: string
  onTimeline?: (tl: gsap.core.Timeline | null) => void
  controlRef?: RefObject<SplitRevealHandle | null>
}

export function SplitReveal({
  as: Tag = 'p',
  id,
  text,
  children,
  by = 'words',
  delay = 0,
  duration = 0.65,
  stagger = 0.045,
  trigger = 'mount',
  className = '',
  onTimeline,
  controlRef,
}: SplitRevealProps) {
  const textRef = useRef<HTMLElement | null>(null)
  const timelineRef = useRef<gsap.core.Timeline | null>(null)
  const splitRef = useRef<SplitText | null>(null)
  const onTimelineRef = useRef(onTimeline)
  const prefersReducedMotion = useReducedMotion()

  useEffect(() => {
    onTimelineRef.current = onTimeline
  }, [onTimeline])

  useImperativeHandle(
    controlRef,
    () => ({
      getTimeline: () => timelineRef.current,
      play: () => {
        timelineRef.current?.play(0)
      },
      revert: () => {
        splitRef.current?.revert()
      },
    }),
    [],
  )

  useGSAP(
    () => {
      const el = textRef.current
      if (!el) return

      if (prefersReducedMotion) {
        gsap.set(el, { opacity: 1, clearProps: 'transform' })
        timelineRef.current = null
        onTimelineRef.current?.(null)
        return
      }

      const isHeading = Tag === 'h1' || Tag === 'h2' || Tag === 'h3'
      const split = SplitText.create(el, {
        type: by,
        mask: by,
        autoSplit: true,
        tag: isHeading ? 'div' : 'span',
        aria: isHeading ? 'auto' : 'none',
        onSplit: (self) => {
          const targets = by === 'lines' ? self.lines : self.words

          // Slight horizontal padding on masks prevents clipping slanted serif italics.
          for (const maskEl of self.masks) {
            const htmlMask = maskEl as HTMLElement
            htmlMask.style.paddingInline = '0.06em'
            htmlMask.style.marginInline = '-0.06em'
            htmlMask.style.paddingBlockEnd = '0.08em'
            htmlMask.style.marginBlockEnd = '-0.08em'
          }

          const tl = gsap.timeline({
            paused: trigger === 'manual',
            delay: trigger === 'mount' ? delay : 0,
          })

          tl.fromTo(
            targets,
            { yPercent: 115, opacity: 0 },
            {
              yPercent: 0,
              opacity: 1,
              duration,
              stagger,
              ease: 'power3.out',
              ...(trigger === 'mount' ? { clearProps: 'willChange' } : {}),
            },
          )

          timelineRef.current = tl
          onTimelineRef.current?.(tl)
          return tl
        },
      })

      splitRef.current = split

      return () => {
        timelineRef.current = null
        onTimelineRef.current?.(null)
        split.revert()
        splitRef.current = null
      }
    },
    {
      dependencies: [prefersReducedMotion, text, by, delay, duration, stagger, trigger],
      revertOnUpdate: true,
    },
  )

  return (
    <Tag
      ref={(node: HTMLElement | null) => {
        textRef.current = node
      }}
      id={id}
      className={className}
    >
      {children ?? text}
    </Tag>
  )
}
