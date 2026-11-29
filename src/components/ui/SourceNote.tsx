import { useId, useState } from 'react'
import { formatStatSource, type StatEntry } from '@/data/stats'

export interface SourceNoteProps {
  stat: StatEntry
  className?: string
}

/**
 * Accessible toggletip/disclosure placeholder for stat citations.
 * Later phases will position and style this alongside stat callouts.
 */
export function SourceNote({ stat, className = '' }: SourceNoteProps) {
  const [open, setOpen] = useState(false)
  const noteId = useId()
  const summary = formatStatSource(stat)

  return (
    <span className={`relative inline-flex items-center gap-1.5 ${className}`}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={noteId}
        onClick={() => setOpen((prev) => !prev)}
        onKeyDown={(event) => {
          if (event.key === 'Escape' && open) {
            setOpen(false)
          }
        }}
        className="mono-label inline-flex min-h-6 min-w-6 items-center justify-center rounded-full border border-line px-2 py-0.5 text-[0.6875rem] text-muted hover:border-ink hover:text-ink"
      >
        Source
      </button>
      {open ? (
        <span
          id={noteId}
          role="note"
          className="card-surface absolute left-0 top-full z-20 mt-2 w-72 bg-paper p-3 text-xs text-ink shadow-sm"
        >
          <span className="block font-mono text-[0.6875rem] uppercase tracking-wider text-muted">
            {stat.kind}
          </span>
          <span className="mt-1 block leading-relaxed">{summary}</span>
          {stat.url ? (
            <a
              href={stat.url}
              target="_blank"
              rel="noreferrer"
              className="mt-1.5 inline-block underline underline-offset-2"
            >
              View reference
            </a>
          ) : null}
        </span>
      ) : null}
    </span>
  )
}
