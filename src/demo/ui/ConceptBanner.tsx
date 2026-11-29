import { useId, useState } from 'react'
import { demoCopy } from '@/data/demo'

export interface ConceptBannerProps {
  banner?: string
  bannerNote?: string
}

export function ConceptBanner({ banner, bannerNote }: ConceptBannerProps) {
  const [privacyOpen, setPrivacyOpen] = useState(false)
  const noteId = useId()

  return (
    <div className="rounded-2xl border border-stage-ink/15 bg-[#121620] p-4 text-stage-ink">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="font-mono text-xs font-medium text-stage-ink">
            {banner ?? demoCopy.bannerBase}
          </p>
          {bannerNote ? (
            <p className="mt-1 text-xs leading-relaxed text-caution">{bannerNote}</p>
          ) : null}
          <p className="mt-1 text-xs leading-relaxed text-stage-ink/75">{demoCopy.honestyLine}</p>
        </div>

        <button
          type="button"
          aria-expanded={privacyOpen}
          aria-controls={noteId}
          onClick={() => setPrivacyOpen((prev) => !prev)}
          onKeyDown={(event) => {
            if (event.key === 'Escape' && privacyOpen) {
              setPrivacyOpen(false)
            }
          }}
          className="mono-label min-h-8 shrink-0 cursor-pointer rounded-full border border-stage-ink/30 px-3 py-1 text-[0.6875rem] text-stage-ink hover:border-stage-ink"
        >
          {demoCopy.privacyTitle}
        </button>
      </div>

      {privacyOpen ? (
        <p
          id={noteId}
          className="mt-3 border-t border-stage-ink/15 pt-3 text-xs leading-relaxed text-stage-ink/85"
        >
          {demoCopy.privacyNote}
        </p>
      ) : null}
    </div>
  )
}
