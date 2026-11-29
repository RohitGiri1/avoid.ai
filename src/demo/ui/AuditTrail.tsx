import { useEffect, useRef } from 'react'
import { demoCopy } from '@/data/demo'
import { formatRelativeTime } from '@/demo/engine/runner'
import type { AuditEntry, EngineStatus, StepDef } from '@/demo/types'
import { useReducedMotion } from '@/hooks/useReducedMotion'
import { gsap } from '@/lib/gsap'

export interface AuditTrailProps<I, S> {
  log: readonly AuditEntry[]
  status: EngineStatus
  currentStepIndex: number
  steps: readonly StepDef<I, S>[]
}

export function AuditTrail<I, S>({ log, status, currentStepIndex, steps }: AuditTrailProps<I, S>) {
  const prefersReducedMotion = useReducedMotion()
  const listRef = useRef<HTMLOListElement>(null)
  const prevCountRef = useRef(0)

  useEffect(() => {
    if (prefersReducedMotion || !listRef.current) {
      prevCountRef.current = log.length
      return
    }

    const items = Array.from(listRef.current.children) as HTMLElement[]
    if (items.length > prevCountRef.current) {
      const added = items.slice(prevCountRef.current)
      gsap.fromTo(
        added,
        { opacity: 0, y: 6 },
        {
          opacity: 1,
          y: 0,
          duration: 0.25,
          stagger: 0.04,
          ease: 'power2.out',
          clearProps: 'transform',
        },
      )
    }
    prevCountRef.current = items.length
  }, [log.length, prefersReducedMotion])

  let announcement = ''
  if (status === 'running' && currentStepIndex >= 0 && steps[currentStepIndex]) {
    announcement = `Step ${currentStepIndex + 1} of ${steps.length}: ${steps[currentStepIndex].label}`
  } else if (status === 'paused') {
    announcement = 'Demo paused.'
  } else if (status === 'complete') {
    announcement = 'Demo run complete.'
  } else if (status === 'error') {
    announcement = 'Demo encountered an error.'
  }

  return (
    <div className="rounded-2xl border border-stage-ink/15 bg-[#121620] p-4 text-stage-ink">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stage-ink/15 pb-2.5">
        <h2 className="mono-label text-xs text-stage-ink">Audit trail</h2>
        <span aria-live="polite" className="font-mono text-[0.6875rem] text-stage-ink/75">
          {announcement}
        </span>
      </div>

      <div
        tabIndex={0}
        role="region"
        aria-label="Audit trail log"
        className="mt-3 max-h-60 overflow-y-auto pr-1 focus-visible:outline-2 focus-visible:outline-stage-ink"
      >
        {log.length === 0 ? (
          <p className="font-mono text-xs text-stage-ink/70">
            No events recorded yet. Load a sample pack and press Run.
          </p>
        ) : (
          <ol ref={listRef} className="space-y-2 font-mono text-xs">
            {log.map((entry, idx) => (
              <li
                key={`${entry.stepId}-${idx}`}
                className="flex flex-wrap items-baseline gap-2 border-b border-stage-ink/10 pb-2 last:border-b-0"
              >
                <span className="shrink-0 text-[0.6875rem] text-stage-ink/75">
                  {formatRelativeTime(entry.atMs)}
                </span>

                {entry.actor !== 'none' ? (
                  <span className="rounded-full border border-stage-ink/25 px-2 py-0.5 text-[0.625rem] uppercase text-stage-ink/85">
                    {entry.actor}
                  </span>
                ) : null}

                {entry.tag ? (
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[0.625rem] uppercase ${
                      entry.tag === 'live'
                        ? 'border-verified/60 text-stage-ink'
                        : entry.tag === 'ai-concept'
                          ? 'border-caution/70 text-stage-ink'
                          : 'border-stage-ink/25 text-stage-ink/80'
                    }`}
                  >
                    {demoCopy.stepTagLabels[entry.tag]}
                  </span>
                ) : null}

                <span className="min-w-0 flex-1 leading-relaxed text-stage-ink">
                  {entry.message}
                </span>
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  )
}
