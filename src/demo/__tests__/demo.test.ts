import { describe, expect, it, vi } from 'vitest'
import { createScenarioRunner } from '@/demo/engine/runner'
import { isValidManifest, parseManifest } from '@/demo/manifest'
import {
  computeSha256,
  MAX_FILE_BYTES,
  recognizeFiles,
  shortHash,
  validateFile,
} from '@/demo/recognition'
import type { DemoManifest, ScenarioDef } from '@/demo/types'

interface ToyInput {
  fileHash: string
  multiplier: number
}

interface ToyState {
  order: string[]
  recordedCalls: number
  liveCalls: number
  extractedBase: number
  computedTotal: number
}

function makeToyScenario(opts?: {
  throwAtStep?: string
  delayMs?: number
}): ScenarioDef<ToyInput, ToyState> {
  const delay = opts?.delayMs ?? 40
  return {
    id: 'underwriting',
    title: 'Toy Scenario',
    banner: 'Test banner',
    accepts: () => ({ fileHash: 'abc', multiplier: 2 }),
    initialState: () => ({
      order: [],
      recordedCalls: 0,
      liveCalls: 0,
      extractedBase: 0,
      computedTotal: 0,
    }),
    steps: [
      {
        id: 'step-recorded',
        label: 'Pre-recorded extraction',
        kind: 'recorded',
        actor: 'code',
        durationMs: delay,
        run: (s) => {
          if (opts?.throwAtStep === 'step-recorded') throw new Error('recorded boom')
          return {
            order: [...s.order, 'step-recorded'],
            recordedCalls: s.recordedCalls + 1,
            extractedBase: 100,
          }
        },
        log: (s) => [
          {
            atMs: 0,
            stepId: 'step-recorded',
            actor: 'code',
            tag: 'recorded',
            message: `Extracted base ${s.extractedBase}`,
          },
        ],
      },
      {
        id: 'step-live',
        label: 'Live calculation',
        kind: 'live',
        actor: 'code',
        durationMs: delay,
        run: (s, input) => {
          if (opts?.throwAtStep === 'step-live') throw new Error('live boom')
          return {
            order: [...s.order, 'step-live'],
            liveCalls: s.liveCalls + 1,
            computedTotal: s.extractedBase * input.multiplier,
          }
        },
        log: (s) => [
          {
            atMs: 0,
            stepId: 'step-live',
            actor: 'code',
            tag: 'live',
            message: `Computed ${s.computedTotal}`,
          },
        ],
      },
      {
        id: 'step-concept',
        label: 'AI concept summary',
        kind: 'ai-concept',
        actor: 'ai',
        durationMs: delay,
        run: (s) => ({
          order: [...s.order, 'step-concept'],
        }),
        log: () => [
          {
            atMs: 0,
            stepId: 'step-concept',
            actor: 'ai',
            tag: 'ai-concept',
            message: 'Illustrative summary',
          },
        ],
      },
    ],
  }
}

describe('Scenario engine', () => {
  it('runs steps sequentially in order', async () => {
    const runner = createScenarioRunner(makeToyScenario({ delayMs: 10 }))
    runner.setInput({ fileHash: 'abc', multiplier: 3 })
    await runner.start()
    const snap = runner.getSnapshot()
    expect(snap.status).toBe('complete')
    expect(snap.state?.order).toEqual(['step-recorded', 'step-live', 'step-concept'])
    expect(snap.state?.computedTotal).toBe(300)
    expect(snap.log.map((e) => e.stepId)).toEqual(['step-recorded', 'step-live', 'step-concept'])
  })

  it('pauses and resumes cleanly with no skipped or double-run steps', async () => {
    const runner = createScenarioRunner(makeToyScenario({ delayMs: 60 }))
    runner.setInput({ fileHash: 'abc', multiplier: 2 })
    const runPromise = runner.start()

    await new Promise((r) => setTimeout(r, 20))
    runner.pause()
    expect(runner.getSnapshot().status).toBe('paused')

    await new Promise((r) => setTimeout(r, 80))
    expect(runner.getSnapshot().status).toBe('paused')
    expect(runner.getSnapshot().state?.order).toEqual([])

    runner.resume()
    await runPromise
    const snap = runner.getSnapshot()
    expect(snap.status).toBe('complete')
    expect(snap.state?.order).toEqual(['step-recorded', 'step-live', 'step-concept'])
    expect(snap.state?.recordedCalls).toBe(1)
    expect(snap.state?.liveCalls).toBe(1)
  })

  it('cancels cleanly on restart without leaked timers', async () => {
    vi.useFakeTimers()
    const runner = createScenarioRunner(makeToyScenario({ delayMs: 500 }))
    runner.setInput({ fileHash: 'abc', multiplier: 2 })
    const promise = runner.start()

    await vi.advanceTimersByTimeAsync(100)
    runner.restart()
    await promise

    expect(runner.getSnapshot().status).toBe('ready')
    expect(runner.getSnapshot().log).toEqual([])
    expect(vi.getTimerCount()).toBe(0)
    vi.useRealTimers()
  })

  it('scales durations by 2x speed', async () => {
    const t1Start = performance.now()
    const r1 = createScenarioRunner(makeToyScenario({ delayMs: 60 }), { speed: 1 })
    r1.setInput({ fileHash: 'abc', multiplier: 2 })
    await r1.start()
    const d1 = performance.now() - t1Start

    const t2Start = performance.now()
    const r2 = createScenarioRunner(makeToyScenario({ delayMs: 60 }), { speed: 2 })
    r2.setInput({ fileHash: 'abc', multiplier: 2 })
    await r2.start()
    const d2 = performance.now() - t2Start

    expect(d2).toBeLessThan(d1 * 0.75)
  })

  it('completes immediately on skipToResult', async () => {
    const runner = createScenarioRunner(makeToyScenario({ delayMs: 500 }))
    runner.setInput({ fileHash: 'abc', multiplier: 4 })
    const p = runner.start()
    await new Promise((r) => setTimeout(r, 15))
    await runner.skipToResult()
    await p

    const snap = runner.getSnapshot()
    expect(snap.status).toBe('complete')
    expect(snap.state?.computedTotal).toBe(400)
    expect(snap.state?.order).toEqual(['step-recorded', 'step-live', 'step-concept'])
  })

  it('rerunLive re-runs only live and subsequent steps while reusing recorded output', async () => {
    let recordedExecCount = 0
    let liveExecCount = 0
    const base = makeToyScenario({ delayMs: 5 })
    const instrumented: ScenarioDef<ToyInput, ToyState> = {
      ...base,
      steps: base.steps.map((step) => ({
        ...step,
        run: (s, input) => {
          if (step.id === 'step-recorded') recordedExecCount += 1
          if (step.id === 'step-live') liveExecCount += 1
          return step.run(s, input)
        },
      })),
    }

    const runner = createScenarioRunner(instrumented, { reducedMotion: true })
    runner.setInput({ fileHash: 'abc', multiplier: 2 })
    await runner.start()

    expect(recordedExecCount).toBe(1)
    expect(liveExecCount).toBe(1)
    expect(runner.getSnapshot().state?.computedTotal).toBe(200)

    await runner.rerunLive({ multiplier: 5 })
    const snap = runner.getSnapshot()
    expect(snap.status).toBe('complete')
    expect(recordedExecCount).toBe(1)
    expect(liveExecCount).toBe(2)
    expect(snap.state?.computedTotal).toBe(500)
    expect(snap.state?.order).toEqual(['step-recorded', 'step-live', 'step-concept'])
  })

  it('runs steps at 0ms delay when reducedMotion is enabled', async () => {
    const tStart = performance.now()
    const runner = createScenarioRunner(makeToyScenario({ delayMs: 1000 }), {
      reducedMotion: true,
    })
    runner.setInput({ fileHash: 'abc', multiplier: 2 })
    await runner.start()
    const elapsed = performance.now() - tStart
    expect(runner.getSnapshot().status).toBe('complete')
    expect(elapsed).toBeLessThan(100)
  })

  it('captures step errors with status error and stepId', async () => {
    const runner = createScenarioRunner(makeToyScenario({ delayMs: 5, throwAtStep: 'step-live' }), {
      reducedMotion: true,
    })
    runner.setInput({ fileHash: 'abc', multiplier: 2 })
    await runner.start()

    const snap = runner.getSnapshot()
    expect(snap.status).toBe('error')
    expect(snap.errorStepId).toBe('step-live')
    expect(snap.errorMessage).toBe('live boom')
  })
})

describe('SHA-256 recognition and file validation', () => {
  it('hashes known bytes and matches manifest entry by sha256', async () => {
    const content = 'date,amount\n2026-03-01,1000\n'
    const file = new File([content], 'statement.csv', { type: 'text/csv' })
    const hash = await computeSha256(file)
    expect(hash).toMatch(/^[0-9a-f]{64}$/)
    expect(shortHash(hash!)).toHaveLength(12)

    const manifest: DemoManifest = {
      version: 1,
      packs: [
        {
          id: 'pack-1',
          scenario: 'underwriting',
          title: 'Pack One',
          persona: 'A. Sample',
          summary: 'Summary',
          tests: 'Tests balance math',
          files: [
            {
              name: 'statement.csv',
              kind: 'bank-statement',
              path: '/test-docs/statement.csv',
              sha256: hash!,
              bytes: file.size,
            },
          ],
        },
      ],
    }

    const res = await recognizeFiles([file], manifest, { scenario: 'underwriting' })
    expect(res.recognized).toHaveLength(1)
    expect(res.recognized[0].pack.id).toBe('pack-1')
    expect(res.unrecognized).toHaveLength(0)
    expect(res.rejected).toHaveLength(0)

    const unknown = new File(['different'], 'unknown.csv', { type: 'text/csv' })
    const resUnknown = await recognizeFiles([unknown], manifest, { scenario: 'underwriting' })
    expect(resUnknown.recognized).toHaveLength(0)
    expect(resUnknown.unrecognized).toHaveLength(1)

    // Insecure context fallback (filename + bytes match)
    const fallbackRes = await recognizeFiles([file], manifest, {
      scenario: 'underwriting',
      forceFallback: true,
    })
    expect(fallbackRes.usedFallback).toBe(true)
    expect(fallbackRes.recognized).toHaveLength(1)
    expect(fallbackRes.recognized[0].fallbackMatchedByName).toBe(true)
  })

  it('rejects unsupported file extensions and oversized files (> 10 MB)', () => {
    expect(validateFile({ name: 'script.exe', size: 100 })).toMatch(/Unsupported file type/i)
    expect(validateFile({ name: 'huge.pdf', size: MAX_FILE_BYTES + 1 })).toMatch(/10 MB/i)
    expect(validateFile({ name: 'ok.pdf', size: 512 })).toBeNull()
  })
})

describe('Manifest validation', () => {
  it('accepts valid and empty manifests and rejects malformed ones', () => {
    expect(isValidManifest({ version: 1, packs: [] })).toBe(true)

    const valid = parseManifest({
      version: 1,
      packs: [
        {
          id: 'p1',
          scenario: 'compliance',
          title: 'Circular Check',
          persona: 'C. Officer',
          summary: 'Summary',
          tests: 'Tests circular obligations',
          files: [
            {
              name: 'circular.pdf',
              kind: 'circular',
              path: '/test-docs/circular.pdf',
              sha256: 'a'.repeat(64),
              bytes: 1200,
            },
          ],
        },
      ],
    })
    expect(valid.packs).toHaveLength(1)

    expect(() => parseManifest({ version: 2, packs: [] })).toThrow()
    expect(() => parseManifest({ version: 1, packs: [{ id: 'bad' }] })).toThrow()
    expect(() => parseManifest(null)).toThrow()

    const extended = parseManifest({
      version: 1,
      packs: [
        {
          id: 'uw-1',
          scenario: 'underwriting',
          title: 'Underwriting Pack',
          persona: 'A. Demo',
          summary: 'Summary',
          tests: 'Tests application + itr + gst kinds and extractionRecord',
          files: [
            {
              name: 'app.pdf',
              kind: 'application-form',
              path: '/test-docs/uw-1/app.pdf',
              sha256: 'b'.repeat(64),
              bytes: 1024,
            },
            {
              name: 'itr.pdf',
              kind: 'itr-summary',
              path: '/test-docs/uw-1/itr.pdf',
              sha256: 'c'.repeat(64),
              bytes: 900,
            },
            {
              name: 'gst.pdf',
              kind: 'gst-summary',
              role: 'original',
              path: '/test-docs/uw-1/gst.pdf',
              sha256: 'd'.repeat(64),
              bytes: 950,
            },
            {
              name: 'amendment.pdf',
              kind: 'circular',
              role: 'amendment',
              path: '/test-docs/uw-1/amendment.pdf',
              sha256: 'f'.repeat(64),
              bytes: 1100,
            },
          ],
          extractionRecord: {
            path: '/test-docs/uw-1/extraction-record.json',
            sha256: 'e'.repeat(64),
            bytes: 2048,
          },
        },
      ],
    })
    expect(extended.packs[0].extractionRecord?.bytes).toBe(2048)
    expect(extended.packs[0].files[3].role).toBe('amendment')

    expect(() =>
      parseManifest({
        version: 1,
        packs: [
          {
            id: 'role-bad',
            scenario: 'compliance',
            title: 'Bad Role',
            persona: 'Scenario',
            summary: 'Summary',
            tests: 'Rejects unknown file role',
            files: [
              {
                name: 'bad.pdf',
                kind: 'circular',
                role: 'supersedes',
                path: '/test-docs/bad.pdf',
                sha256: 'a'.repeat(64),
                bytes: 100,
              },
            ],
          },
        ],
      }),
    ).toThrow()

    expect(() =>
      parseManifest({
        version: 1,
        packs: [
          {
            id: 'uw-bad',
            scenario: 'underwriting',
            title: 'Bad Record',
            persona: 'A. Demo',
            summary: 'Summary',
            tests: 'Rejects malformed extractionRecord',
            files: [],
            extractionRecord: {
              path: '/test-docs/bad.json',
              sha256: 'not-a-hash',
              bytes: 10,
            },
          },
        ],
      }),
    ).toThrow()
  })
})
