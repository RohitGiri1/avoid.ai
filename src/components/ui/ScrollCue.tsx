import { useRef } from 'react'
import { useReducedMotion } from '@/hooks/useReducedMotion'
import { gsap, useGSAP } from '@/lib/gsap'

export interface ScrollCueProps {
  label: string
  className?: string
}

export function ScrollCue({ label, className = '' }: ScrollCueProps) {
  const rootRef = useRef<HTMLDivElement>(null)
  const lineRef = useRef<HTMLSpanElement>(null)
  const prefersReducedMotion = useReducedMotion()

  useGSAP(
    () => {
      if (prefersReducedMotion || !lineRef.current) {
        if (lineRef.current) {
          gsap.set(lineRef.current, { scaleY: 1, opacity: 1 })
        }
        return
      }

      gsap.fromTo(
        lineRef.current,
        { scaleY: 0.45, opacity: 0.45 },
        {
          scaleY: 1,
          opacity: 1,
          duration: 1.2,
          repeat: -1,
          yoyo: true,
          ease: 'sine.inOut',
        },
      )
    },
    { scope: rootRef, dependencies: [prefersReducedMotion], revertOnUpdate: true },
  )

  return (
    <div
      ref={rootRef}
      aria-hidden="true"
      className={`inline-flex flex-col items-center gap-2 text-muted select-none ${className}`}
    >
      <span className="mono-label text-[11px] tracking-[0.14em]">{label}</span>
      <span className="flex flex-col items-center">
        <span ref={lineRef} className="block h-6 w-px origin-top bg-current" />
        <svg
          width="9"
          height="6"
          viewBox="0 0 9 6"
          fill="none"
          aria-hidden="true"
          className="-mt-px"
        >
          <path
            d="M1 1L4.5 4.5L8 1"
            stroke="currentColor"
            strokeWidth="1.25"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
    </div>
  )
}
