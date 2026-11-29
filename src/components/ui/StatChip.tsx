import { SourceNote } from '@/components/ui/SourceNote'
import type { ClaimEntry } from '@/data/claims'
import type { StatEntry } from '@/data/stats'

export interface StatChipProps {
  label: string
  stat?: StatEntry
  claim?: ClaimEntry
  className?: string
}

export function StatChip({ label, stat, claim, className = '' }: StatChipProps) {
  const showKindBadge = stat && stat.kind !== 'cited'
  const sourceTypes = stat?.sourceType
    ? [stat.sourceType]
    : claim
      ? Array.from(new Set(claim.sources.map((s) => s.type)))
      : []

  return (
    <span
      className={`inline-flex flex-wrap items-center gap-2 rounded-full border border-line bg-paper px-3.5 py-1.5 text-xs text-ink ${className}`}
    >
      <span className="font-mono font-medium tracking-tight">{label}</span>

      {showKindBadge ? (
        <span className="rounded-full border border-caution px-2 py-0.5 font-mono text-[0.625rem] uppercase tracking-wider text-ink">
          {stat.kind}
        </span>
      ) : null}

      {claim?.advisory ? (
        <span className="rounded-full border border-caution px-2 py-0.5 font-mono text-[0.625rem] uppercase tracking-wider text-ink">
          advisory
        </span>
      ) : null}

      {sourceTypes.map((type) => (
        <span
          key={type}
          className="rounded-full border border-line px-2 py-0.5 font-mono text-[0.625rem] uppercase tracking-wider text-muted"
        >
          {type}
        </span>
      ))}

      {stat || claim ? <SourceNote stat={stat} claim={claim} /> : null}
    </span>
  )
}
