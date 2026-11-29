import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { useReducedMotion } from '@/hooks/useReducedMotion'
import { gsap, useGSAP } from '@/lib/gsap'

export interface FlipCardProps {
  frontTitle: string
  backText: string
  badge?: string
  backFooter?: ReactNode
  previewFlipped?: boolean
  className?: string
}

export function FlipCard({
  frontTitle,
  backText,
  badge,
  backFooter,
  previewFlipped = false,
  className = '',
}: FlipCardProps) {
  const prefersReducedMotion = useReducedMotion()
  const [pinned, setPinned] = useState(false)
  const [hovered, setHovered] = useState(false)
  const cardInnerRef = useRef<HTMLDivElement>(null)
  const frontBtnRef = useRef<HTMLButtonElement>(null)
  const backBtnRef = useRef<HTMLButtonElement>(null)
  const backId = useId()

  const isFlipped = pinned || hovered || previewFlipped

  useGSAP(
    () => {
      if (prefersReducedMotion || !cardInnerRef.current) return

      gsap.to(cardInnerRef.current, {
        rotateY: isFlipped ? 180 : 0,
        duration: 0.55,
        ease: 'power2.inOut',
        overwrite: 'auto',
      })
    },
    { dependencies: [isFlipped, prefersReducedMotion] },
  )

  useEffect(() => {
    if (!pinned) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setPinned(false)
        setHovered(false)
        frontBtnRef.current?.focus()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [pinned])

  if (prefersReducedMotion) {
    return (
      <article
        className={`card-surface flex flex-col justify-between bg-paper p-6 text-ink ${className}`}
      >
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xl font-semibold tracking-tight sm:text-2xl">{frontTitle}</h3>
            {badge ? (
              <span className="mono-label rounded-full border border-line px-2.5 py-0.5 text-[0.6875rem] text-muted">
                {badge}
              </span>
            ) : null}
          </div>
          <p className="mt-4 text-sm leading-relaxed text-ink sm:text-base">{backText}</p>
        </div>
        {backFooter ? <div className="mt-5 flex flex-wrap gap-2">{backFooter}</div> : null}
      </article>
    )
  }

  const canFineHover = () =>
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(hover: hover) and (pointer: fine)').matches

  return (
    <div
      className={`relative min-h-[340px] sm:min-h-[370px] [perspective:1200px] ${
        isFlipped ? 'z-20' : 'z-0'
      } ${className}`}
      onMouseEnter={() => {
        if (canFineHover()) setHovered(true)
      }}
      onMouseLeave={() => {
        if (canFineHover()) setHovered(false)
      }}
    >
      <div
        ref={cardInnerRef}
        style={{ transformStyle: 'preserve-3d' }}
        className="relative h-full min-h-[340px] w-full sm:min-h-[370px]"
      >
        {/* Front Face */}
        <button
          ref={frontBtnRef}
          type="button"
          aria-expanded={isFlipped}
          aria-controls={backId}
          tabIndex={isFlipped ? -1 : 0}
          onClick={() => {
            setPinned(true)
            requestAnimationFrame(() => backBtnRef.current?.focus())
          }}
          style={{ backfaceVisibility: 'hidden' }}
          className={`card-surface absolute inset-0 flex h-full w-full flex-col justify-between bg-paper p-6 text-left text-ink transition-opacity duration-150 ${
            isFlipped
              ? 'pointer-events-none opacity-0'
              : 'cursor-pointer opacity-100 hover:border-ink'
          }`}
        >
          <span className="mono-label text-muted">Shift</span>
          <span className="headline-lg text-[clamp(1.65rem,2.6vw,2.25rem)] text-ink">
            {frontTitle}
          </span>
          <span aria-hidden="true" className="mono-label text-muted">
            Tap or click to inspect →
          </span>
        </button>

        {/* Back Face (in flow so tall chip lists never clip) */}
        <div
          id={backId}
          aria-hidden={!isFlipped}
          inert={!isFlipped ? true : undefined}
          style={{ backfaceVisibility: 'hidden', transform: 'rotateY(180deg)' }}
          onClick={() => {
            if (!pinned) return
            setPinned(false)
            setHovered(false)
            frontBtnRef.current?.focus()
          }}
          className={`card-surface relative flex h-full min-h-[340px] w-full flex-col justify-between bg-paper p-6 text-left text-ink transition-opacity duration-150 sm:min-h-[370px] ${
            isFlipped ? 'opacity-100 border-ink' : 'pointer-events-none opacity-0'
          }`}
        >
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="mono-label text-muted">{frontTitle}</span>
              <div className="flex items-center gap-2">
                {badge ? (
                  <span className="mono-label rounded-full border border-line px-2.5 py-0.5 text-[0.6875rem] text-ink">
                    {badge}
                  </span>
                ) : null}
                <button
                  ref={backBtnRef}
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation()
                    setPinned(false)
                    setHovered(false)
                    frontBtnRef.current?.focus()
                  }}
                  aria-label={`Flip ${frontTitle} card to front`}
                  className="mono-label min-h-7 rounded-full border border-line px-2.5 py-0.5 text-[0.6875rem] text-muted hover:border-ink hover:text-ink"
                >
                  Front
                </button>
              </div>
            </div>

            <p className="mt-4 text-sm leading-relaxed text-ink sm:text-[0.9375rem]">{backText}</p>
          </div>

          {backFooter ? (
            <div onClick={(event) => event.stopPropagation()} className="mt-4 flex flex-wrap gap-2">
              {backFooter}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  )
}
