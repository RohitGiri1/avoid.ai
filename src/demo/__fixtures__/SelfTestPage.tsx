import { useEffect, useState } from 'react'
import {
  buildSelfTestManifest,
  FIXTURE_FILE_BYTES,
  resolveFixtureBytes,
  selfTestScenario,
} from '@/demo/__fixtures__/selfTestScenario'
import type { DemoManifest, PackFileEntry } from '@/demo/types'
import { DemoShell } from '@/demo/ui/DemoShell'

export default function SelfTestPage() {
  const [manifest, setManifest] = useState<DemoManifest>({ version: 1, packs: [] })
  const [blobUrls, setBlobUrls] = useState<Record<string, string>>({})
  const [editBalance, setEditBalance] = useState('230000')

  useEffect(() => {
    let active = true
    let created: Record<string, string> = {}

    void buildSelfTestManifest().then((m) => {
      if (!active) return
      const urls: Record<string, string> = {}
      for (const [path, bytes] of Object.entries(FIXTURE_FILE_BYTES)) {
        const blob = new Blob([new Uint8Array(bytes)], { type: 'text/plain' })
        urls[path] = URL.createObjectURL(blob)
      }
      created = urls
      setBlobUrls(urls)
      setManifest(m)
    })

    return () => {
      active = false
      for (const url of Object.values(created)) {
        URL.revokeObjectURL(url)
      }
    }
  }, [])

  const resolveDownloadUrl = (entry: PackFileEntry) => blobUrls[entry.path] ?? entry.path

  return (
    <DemoShell
      scenarioId="underwriting"
      scenarioDef={selfTestScenario}
      manifestOverride={manifest}
      resolveFileBytes={resolveFixtureBytes}
      resolveDownloadUrl={resolveDownloadUrl}
      renderResult={({ status, state, rerunLive }) => {
        if (!state || status === 'idle' || status === 'ready') return null

        return (
          <div className="rounded-2xl border border-stage-ink/20 bg-[#121620] p-4 text-stage-ink">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="mono-label text-xs text-stage-ink">Self-test output</h2>
              <span
                className={`mono-label rounded-full border px-2.5 py-0.5 text-[0.625rem] ${
                  state.delta === 0 ? 'border-verified text-verified' : 'border-risk text-risk'
                }`}
              >
                {state.delta === 0
                  ? '✓ Balanced'
                  : `! Delta ₹${state.delta.toLocaleString('en-IN')}`}
              </span>
            </div>

            <p className="mt-2 font-mono text-xs text-stage-ink/85">
              Expected ₹{state.extractedExpectedBalance.toLocaleString('en-IN')} · Stated ₹
              {state.statedBalance.toLocaleString('en-IN')}
            </p>
            {state.conceptSummary ? (
              <p className="mt-2 text-xs text-stage-ink/85">{state.conceptSummary}</p>
            ) : null}
            {state.analystNote ? (
              <p className="mt-1 text-xs font-medium text-stage-ink">{state.analystNote}</p>
            ) : null}

            {status === 'complete' ? (
              <form
                onSubmit={(event) => {
                  event.preventDefault()
                  const parsed = Number.parseInt(editBalance, 10)
                  if (Number.isFinite(parsed)) {
                    void rerunLive({ statedBalance: parsed })
                  }
                }}
                className="mt-4 flex flex-wrap items-end gap-2 border-t border-stage-ink/15 pt-3"
              >
                <div>
                  <label
                    htmlFor="selftest-balance-input"
                    className="mono-label block text-[0.625rem] text-stage-ink/75"
                  >
                    Override stated balance
                  </label>
                  <input
                    id="selftest-balance-input"
                    type="number"
                    value={editBalance}
                    onChange={(event) => setEditBalance(event.target.value)}
                    className="mt-1 rounded-lg border border-stage-ink/30 bg-stage px-2.5 py-1 font-mono text-xs text-stage-ink"
                  />
                </div>
                <button
                  type="submit"
                  className="mono-label min-h-8 cursor-pointer rounded-full border border-stage-ink bg-stage-ink px-3 py-1 text-[0.6875rem] text-stage"
                >
                  Re-run live checks
                </button>
              </form>
            ) : null}
          </div>
        )
      }}
    />
  )
}
