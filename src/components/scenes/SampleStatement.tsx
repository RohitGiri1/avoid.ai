import { useRef, useState } from 'react'
import {
  formatInrAmount,
  sampleStatementMeta,
  sampleStatementRows,
  verifyRunningBalance,
} from '@/data/sampleStatement'
import { useReducedMotion } from '@/hooks/useReducedMotion'
import { gsap, ScrollTrigger } from '@/lib/gsap'

export interface SampleStatementProps {
  interactive: boolean
}

const MISMATCH = verifyRunningBalance(sampleStatementRows)

export function SampleStatement({ interactive }: SampleStatementProps) {
  const prefersReducedMotion = useReducedMotion()
  const [wrongIds, setWrongIds] = useState<Record<string, boolean>>({})
  const [solved, setSolved] = useState(false)
  const rowRefs = useRef<Record<string, HTMLTableRowElement | null>>({})

  const handleRowSelect = (rowId: string) => {
    if (!interactive) return

    if (MISMATCH && rowId === MISMATCH.row.id) {
      setSolved(true)
      requestAnimationFrame(() => ScrollTrigger.refresh())
      return
    }

    setWrongIds((prev) => ({ ...prev, [rowId]: true }))

    const rowEl = rowRefs.current[rowId]
    if (rowEl && !prefersReducedMotion) {
      gsap.fromTo(
        rowEl,
        { x: -5 },
        {
          x: 0,
          duration: 0.35,
          ease: 'elastic.out(1, 0.35)',
          clearProps: 'transform',
        },
      )
    }
  }

  return (
    <div className="w-full max-w-3xl rounded-card border border-stage-ink/20 bg-[#121620] p-4 text-stage-ink shadow-xl sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stage-ink/15 pb-3">
        <div>
          <p className="font-mono text-xs font-semibold tracking-wide text-stage-ink">
            {sampleStatementMeta.bankName} · {sampleStatementMeta.accountHolder}
          </p>
          <p className="font-mono text-[0.6875rem] text-stage-ink/70">
            Account {sampleStatementMeta.accountMask} · {sampleStatementMeta.currency}
          </p>
        </div>
        <span className="mono-label rounded-full border border-stage-ink/25 px-2.5 py-1 text-[0.6875rem] text-stage-ink/85">
          {sampleStatementMeta.label}
        </span>
      </div>

      <div
        tabIndex={0}
        role="region"
        aria-label="Sample bank statement transactions"
        className="mt-3 overflow-x-auto"
      >
        <table className="w-full min-w-[460px] border-collapse text-left font-mono text-xs">
          <thead>
            <tr className="border-b border-stage-ink/15 text-[0.6875rem] uppercase tracking-wider text-stage-ink/70">
              <th scope="col" className="py-2 pr-3 font-medium">
                Date
              </th>
              <th scope="col" className="py-2 pr-3 font-medium">
                Particulars
              </th>
              <th scope="col" className="py-2 pr-3 text-right font-medium">
                Debit
              </th>
              <th scope="col" className="py-2 pr-3 text-right font-medium">
                Credit
              </th>
              <th scope="col" className="py-2 text-right font-medium">
                Balance
              </th>
            </tr>
          </thead>
          <tbody>
            {sampleStatementRows.map((row) => {
              const isTarget = MISMATCH?.row.id === row.id
              const isFlaggedRisk = solved && isTarget
              const isVerifiedRow = solved && !isTarget
              const isWrongChecked = Boolean(wrongIds[row.id]) && !solved

              return (
                <tr
                  key={row.id}
                  ref={(el) => {
                    rowRefs.current[row.id] = el
                  }}
                  onClick={() => handleRowSelect(row.id)}
                  className={`border-b border-stage-ink/10 transition-colors ${
                    interactive ? 'cursor-pointer hover:bg-stage-ink/5' : ''
                  } ${
                    isFlaggedRisk
                      ? 'bg-risk/15 text-stage-ink'
                      : isVerifiedRow
                        ? 'bg-verified/5 text-stage-ink'
                        : 'text-stage-ink'
                  }`}
                >
                  <td className="py-2.5 pr-3 whitespace-nowrap text-stage-ink/80">{row.date}</td>
                  <th scope="row" className="py-2.5 pr-3 font-normal">
                    <button
                      type="button"
                      tabIndex={interactive ? 0 : -1}
                      aria-disabled={!interactive}
                      onClick={(event) => {
                        event.stopPropagation()
                        handleRowSelect(row.id)
                      }}
                      className="flex w-full items-center gap-2 text-left text-stage-ink focus-visible:outline-2 focus-visible:outline-stage-ink"
                    >
                      {isFlaggedRisk ? (
                        <span
                          aria-hidden="true"
                          className={`relative inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-risk text-[10px] font-bold text-paper ${
                            prefersReducedMotion ? '' : 'ring-4 ring-risk/30'
                          }`}
                        >
                          !
                        </span>
                      ) : null}

                      {isVerifiedRow ? (
                        <span
                          aria-hidden="true"
                          className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-verified/20 text-[10px] font-bold text-verified"
                        >
                          ✓
                        </span>
                      ) : null}

                      <span className="truncate">{row.narration}</span>

                      {isVerifiedRow ? <span className="sr-only">Verified consistent</span> : null}
                    </button>

                    {isWrongChecked ? (
                      <span className="mt-1 block text-[0.6875rem] text-stage-ink/75">
                        Looks consistent.
                      </span>
                    ) : null}

                    {isFlaggedRisk && MISMATCH ? (
                      <span
                        role="status"
                        className="mt-1.5 inline-flex items-center gap-1.5 rounded-md border border-risk/60 bg-stage px-2 py-1 text-[0.6875rem] text-stage-ink"
                      >
                        <span className="font-semibold text-risk">Mismatch: </span>
                        <span>
                          Balance should be {formatInrAmount(MISMATCH.expectedBalance)}, statement
                          says {formatInrAmount(MISMATCH.foundBalance)}
                        </span>
                      </span>
                    ) : null}
                  </th>
                  <td className="py-2.5 pr-3 text-right whitespace-nowrap text-stage-ink/80">
                    {row.debit > 0 ? formatInrAmount(row.debit) : '—'}
                  </td>
                  <td className="py-2.5 pr-3 text-right whitespace-nowrap text-stage-ink/80">
                    {row.credit > 0 ? formatInrAmount(row.credit) : '—'}
                  </td>
                  <td
                    className={`py-2.5 text-right whitespace-nowrap font-medium ${
                      isFlaggedRisk ? 'text-risk' : 'text-stage-ink'
                    }`}
                  >
                    {formatInrAmount(row.balance)}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
