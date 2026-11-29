import { deriveTeaserHeadline, type TeaserPackSnapshot } from '@/data/productTeaser'
import { createScenarioRunner } from '@/demo/engine/runner'
import { parseManifest } from '@/demo/manifest'
import type { Pack, RecognizedFile } from '@/demo/types'
import { acceptUnderwritingFiles, createUnderwritingScenario } from '@/demo/underwriting/scenario'
import type { ExtractionRecord } from '@/demo/underwriting/types'

export interface TeaserSourceLoader {
  loadManifestJson: () => Promise<unknown>
  loadRecordJson: (pack: Pack) => Promise<ExtractionRecord>
}

export async function buildTeaserSnapshot(
  loader: TeaserSourceLoader,
): Promise<TeaserPackSnapshot[]> {
  const manifest = parseManifest(await loader.loadManifestJson())
  const underwritingPacks = manifest.packs.filter((p) => p.scenario === 'underwriting')
  const snapshots: TeaserPackSnapshot[] = []

  const scenario = createUnderwritingScenario({
    loadRecord: loader.loadRecordJson,
  })

  for (const pack of underwritingPacks) {
    const recognized: RecognizedFile[] = pack.files.map((entry) => ({
      file: new File([new Uint8Array([1])], entry.name, { type: 'application/pdf' }),
      pack,
      entry,
      sha256: entry.sha256,
    }))

    const input = acceptUnderwritingFiles(recognized)
    if (!input) {
      throw new Error(`Underwriting scenario rejected pack "${pack.id}" during teaser generation.`)
    }

    const runner = createScenarioRunner(scenario, { reducedMotion: true })
    runner.setInput(input)
    await runner.start()
    const snap = runner.getSnapshot()
    runner.destroy()

    if (snap.status !== 'complete' || !snap.state?.arithmetic || !snap.state.nextAction) {
      throw new Error(`Failed running underwriting scenario for pack "${pack.id}".`)
    }

    const arithmeticPasses = snap.state.arithmetic.passed
    const failingRow = snap.state.arithmetic.firstFailingRow?.rowNumber ?? null
    const allRows = snap.state.effectiveTransactions

    let startIdx = 0
    if (failingRow !== null) {
      const failIdx = allRows.findIndex((r) => r.rowNumber === failingRow)
      if (failIdx >= 0) {
        startIdx = Math.max(0, Math.min(allRows.length - 6, failIdx - 2))
      }
    }

    const ledgerExcerpt = allRows.slice(startIdx, startIdx + 6).map((row) => ({
      rowNumber: row.rowNumber,
      date: row.date,
      narration: row.narration,
      debit: row.debit,
      credit: row.credit,
      balance: row.balance,
    }))

    const suggestedAction = snap.state.nextAction.text

    snapshots.push({
      id: pack.id,
      title: pack.title,
      persona: pack.persona,
      tests: pack.tests,
      arithmeticPasses,
      failingRow,
      flags: snap.state.flags.map((flag) => ({
        title: flag.title,
        severity: flag.severity,
      })),
      suggestedAction,
      headline: deriveTeaserHeadline(suggestedAction),
      ledgerExcerpt,
    })
  }

  return snapshots
}
