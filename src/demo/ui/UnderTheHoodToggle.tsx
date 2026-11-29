import { useId } from 'react'
import { demoCopy } from '@/data/demo'

export interface UnderTheHoodToggleProps {
  enabled: boolean
  onToggle: (next: boolean) => void
}

export function UnderTheHoodToggle({ enabled, onToggle }: UnderTheHoodToggleProps) {
  const labelId = useId()

  return (
    <div className="flex flex-wrap items-center gap-3">
      <button
        type="button"
        role="switch"
        aria-checked={enabled}
        aria-labelledby={labelId}
        onClick={() => onToggle(!enabled)}
        className="inline-flex min-h-9 cursor-pointer items-center gap-2.5 rounded-full border border-stage-ink/25 bg-[#121620] px-3 py-1 text-left hover:border-stage-ink/60"
      >
        <span
          aria-hidden="true"
          className={`relative inline-flex h-4 w-8 shrink-0 items-center rounded-full border transition-colors ${
            enabled ? 'border-stage-ink bg-stage-ink' : 'border-stage-ink/40 bg-transparent'
          }`}
        >
          <span
            className={`block h-3 w-3 rounded-full transition-transform ${
              enabled ? 'translate-x-4 bg-stage' : 'translate-x-0.5 bg-stage-ink'
            }`}
          />
        </span>
        <span id={labelId} className="mono-label text-[0.6875rem] text-stage-ink">
          Under the hood
        </span>
      </button>

      {enabled ? (
        <div className="flex flex-wrap items-center gap-2 text-[0.6875rem] font-mono text-stage-ink/75">
          <span>
            <strong className="text-stage-ink">code</strong>: {demoCopy.actorLegend.code}
          </span>
          <span aria-hidden="true">·</span>
          <span>
            <strong className="text-stage-ink">ai</strong>: {demoCopy.actorLegend.ai}
          </span>
          <span aria-hidden="true">·</span>
          <span>
            <strong className="text-stage-ink">human</strong>: {demoCopy.actorLegend.human}
          </span>
        </div>
      ) : null}
    </div>
  )
}
