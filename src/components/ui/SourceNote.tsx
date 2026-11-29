import { useEffect, useId, useRef, useState } from 'react'
import type { ClaimEntry } from '@/data/claims'
import { formatStatSource, type StatEntry } from '@/data/stats'

export interface SourceNoteProps {
  stat?: StatEntry
  claim?: ClaimEntry
  className?: string
}

/**
 * Keyboard-accessible toggletip displaying full citation metadata for a stat or claim.
 */
export function SourceNote({ stat, claim, className = '' }: SourceNoteProps) {
  const [open, setOpen] = useState(false)
  const [alignRight, setAlignRight] = useState(false)
  const wrapperRef = useRef<HTMLSpanElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const noteId = useId()

  useEffect(() => {
    if (!open) return

    const updateAlignment = () => {
      const el = wrapperRef.current
      if (!el) return
      const rect = el.getBoundingClientRect()
      setAlignRight(rect.left + 300 > window.innerWidth - 16)
    }

    updateAlignment()

    const handlePointerDown = (event: PointerEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setOpen(false)
      }
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false)
        buttonRef.current?.focus()
      }
    }

    document.addEventListener('pointerdown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    window.addEventListener('resize', updateAlignment)

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('resize', updateAlignment)
    }
  }, [open])

  if (!stat && !claim) return null

  const summary = stat ? formatStatSource(stat) : null

  return (
    <span ref={wrapperRef} className={`relative inline-flex items-center gap-1.5 ${className}`}>
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls={noteId}
        onClick={(event) => {
          event.stopPropagation()
          setOpen((prev) => !prev)
        }}
        className="mono-label inline-flex min-h-7 min-w-7 items-center justify-center rounded-full border border-line bg-paper px-2.5 py-0.5 text-[0.6875rem] text-ink hover:border-ink"
      >
        Source
      </button>

      {open ? (
        <span
          id={noteId}
          role="note"
          onClick={(event) => event.stopPropagation()}
          className={`card-surface absolute top-full z-40 mt-2 w-72 max-w-[calc(100vw-2.5rem)] bg-paper p-3.5 text-left text-xs text-ink shadow-md ${
            alignRight ? 'right-0' : 'left-0'
          }`}
        >
          {stat ? (
            <>
              <span className="flex flex-wrap items-center gap-1.5 font-mono text-[0.6875rem] uppercase tracking-wider text-muted">
                <span>{stat.kind}</span>
                {stat.sourceType ? (
                  <span className="rounded-full border border-line px-1.5 py-0.5 text-ink">
                    {stat.sourceType}
                  </span>
                ) : null}
              </span>
              <span className="mt-1.5 block font-mono text-[0.75rem] font-medium text-ink">
                {stat.value.replace(/^>\s*/, '')} {stat.unit}
              </span>
              <span className="mt-1 block leading-relaxed text-ink">{summary}</span>
              {stat.url ? (
                <a
                  href={stat.url}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-2 inline-block font-medium text-ink underline underline-offset-2"
                >
                  View reference
                </a>
              ) : null}
            </>
          ) : null}

          {claim ? (
            <>
              <span className="flex flex-wrap items-center gap-1.5 font-mono text-[0.6875rem] uppercase tracking-wider text-muted">
                <span>{claim.kind}</span>
                {claim.advisory ? (
                  <span className="rounded-full border border-caution px-1.5 py-0.5 text-ink">
                    advisory
                  </span>
                ) : null}
              </span>
              <span className="mt-1.5 block leading-relaxed text-ink">{claim.text}</span>
              {claim.note ? (
                <span className="mt-1 block font-mono text-[0.6875rem] text-muted">
                  {claim.note}
                </span>
              ) : null}
              <span className="mt-2 flex flex-col gap-1.5 border-t border-line pt-2">
                {claim.sources.map((src) => (
                  <span key={src.url} className="block">
                    <span className="mr-1.5 inline-block rounded-full border border-line px-1.5 py-0.5 font-mono text-[0.625rem] uppercase text-ink">
                      {src.type}
                    </span>
                    <a
                      href={src.url}
                      target="_blank"
                      rel="noreferrer"
                      className="font-medium text-ink underline underline-offset-2"
                    >
                      {src.label}
                    </a>
                    {src.asOf ? <span className="text-muted"> · {src.asOf}</span> : null}
                  </span>
                ))}
              </span>
            </>
          ) : null}
        </span>
      ) : null}
    </span>
  )
}
