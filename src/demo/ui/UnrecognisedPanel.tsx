import { demoCopy } from '@/data/demo'

export interface UnrecognisedPanelProps {
  onBrowsePacks: () => void
}

export function UnrecognisedPanel({ onBrowsePacks }: UnrecognisedPanelProps) {
  return (
    <div
      role="status"
      className="rounded-2xl border border-caution/60 bg-caution/10 p-4 text-stage-ink"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <span
            aria-hidden="true"
            className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-caution text-xs font-bold text-caution"
          >
            ?
          </span>
          <p className="text-sm leading-relaxed text-stage-ink">{demoCopy.unrecognisedMessage}</p>
        </div>

        <button
          type="button"
          onClick={onBrowsePacks}
          className="mono-label min-h-9 shrink-0 cursor-pointer rounded-full border border-stage-ink bg-stage-ink px-3.5 py-1.5 text-[0.6875rem] text-stage hover:opacity-90"
        >
          Browse sample packs
        </button>
      </div>
    </div>
  )
}
