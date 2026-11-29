import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useLocation } from 'react-router'
import { demoCopy } from '@/data/demo'
import { resolveDeepLinkedPack } from '@/demo/deepLink'
import { useScenario } from '@/demo/engine/useScenario'
import { loadManifest } from '@/demo/manifest'
import { recognizeFiles } from '@/demo/recognition'
import type {
  AuditEntry,
  DemoManifest,
  Pack,
  PackFileEntry,
  RecognitionResult,
  ScenarioDef,
  ScenarioId,
} from '@/demo/types'
import { AuditTrail } from '@/demo/ui/AuditTrail'
import { ConceptBanner } from '@/demo/ui/ConceptBanner'
import { DemoTabs } from '@/demo/ui/DemoTabs'
import { DocsSidebar } from '@/demo/ui/DocsSidebar'
import { DropZone } from '@/demo/ui/DropZone'
import { PipelineStrip } from '@/demo/ui/PipelineStrip'
import { RunControls } from '@/demo/ui/RunControls'
import { UnderTheHoodToggle } from '@/demo/ui/UnderTheHoodToggle'
import { UnrecognisedPanel } from '@/demo/ui/UnrecognisedPanel'

export interface DemoShellProps<I, S> {
  scenarioId: ScenarioId
  scenarioDef: ScenarioDef<I, S>
  manifestOverride?: DemoManifest
  resolveFileBytes?: (entry: PackFileEntry) => Promise<Uint8Array>
  resolveDownloadUrl?: (entry: PackFileEntry) => string
  renderResult?: (ctx: {
    status: ReturnType<typeof useScenario<I, S>>['status']
    state: S | null
    input: I | null
    stepStatuses: ReturnType<typeof useScenario<I, S>>['stepStatuses']
    rerunLive: (overrides: Partial<I> | ((prev: I) => I)) => Promise<void>
    appendLog: (entry: Omit<AuditEntry, 'atMs'> & { atMs?: number }) => void
    manifest: DemoManifest
  }) => ReactNode
}

export function DemoShell<I, S>({
  scenarioId,
  scenarioDef,
  manifestOverride,
  resolveFileBytes,
  resolveDownloadUrl,
  renderResult,
}: DemoShellProps<I, S>) {
  const [loadedManifest, setLoadedManifest] = useState<DemoManifest>({ version: 1, packs: [] })
  const [loadedManifestError, setLoadedManifestError] = useState<string | null>(null)
  const manifest = manifestOverride ?? loadedManifest
  const manifestError = manifestOverride ? null : loadedManifestError
  const [recognition, setRecognition] = useState<RecognitionResult | null>(null)
  const [showActors, setShowActors] = useState(false)
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false)

  const desktopFirstPackRef = useRef<HTMLButtonElement>(null)
  const mobileFirstPackRef = useRef<HTMLButtonElement>(null)
  const pendingPackAutoStartRef = useRef(false)
  const appliedDeepLinkRef = useRef<string | null>(null)
  const { search } = useLocation()

  useEffect(() => {
    if (manifestOverride) {
      return
    }

    let cancelled = false
    loadManifest()
      .then((loaded) => {
        if (!cancelled) {
          setLoadedManifest(loaded)
          setLoadedManifestError(null)
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setLoadedManifestError(err instanceof Error ? err.message : 'Unable to load manifest.')
        }
      })

    return () => {
      cancelled = true
    }
  }, [manifestOverride])

  const acceptedInput = useMemo(() => {
    if (!recognition || recognition.recognized.length === 0) return null
    return scenarioDef.accepts(recognition.recognized)
  }, [recognition, scenarioDef])

  const rejectionMessage = useMemo(() => {
    if (!recognition || recognition.recognized.length === 0 || acceptedInput !== null) return null
    return scenarioDef.explainRejection?.(recognition.recognized) ?? null
  }, [acceptedInput, recognition, scenarioDef])

  const hasUnrecognisedOnly = Boolean(
    recognition &&
    recognition.recognized.length === 0 &&
    (recognition.unrecognized.length > 0 || recognition.rejected.length > 0),
  )

  const engine = useScenario(scenarioDef, acceptedInput, {
    unrecognised: hasUnrecognisedOnly,
  })
  const { status: engineStatus, start: startEngine } = engine

  useEffect(() => {
    if (pendingPackAutoStartRef.current && engineStatus === 'ready') {
      pendingPackAutoStartRef.current = false
      void startEngine()
    }
  }, [engineStatus, startEngine])

  const handleFilesSelected = useCallback(
    async (files: File[]) => {
      pendingPackAutoStartRef.current = false
      const result = await recognizeFiles(files, manifest, { scenario: scenarioId })
      setRecognition(result)
    },
    [manifest, scenarioId],
  )

  const loadPackIntoRecognition = useCallback(
    async (pack: Pack, autoStart: boolean) => {
      const loadedFiles: File[] = []
      for (const entry of pack.files) {
        let bytes: Uint8Array
        if (resolveFileBytes) {
          bytes = await resolveFileBytes(entry)
        } else {
          const response = await fetch(entry.path)
          if (!response.ok) {
            throw new Error(`Unable to fetch sample document: ${entry.name}`)
          }
          bytes = new Uint8Array(await response.arrayBuffer())
        }
        loadedFiles.push(new File([new Uint8Array(bytes)], entry.name))
      }

      const result = await recognizeFiles(loadedFiles, manifest, { scenario: scenarioId })
      const nextInput = scenarioDef.accepts(result.recognized)
      pendingPackAutoStartRef.current = autoStart && nextInput !== null
      setRecognition(result)
    },
    [manifest, resolveFileBytes, scenarioDef, scenarioId],
  )

  const handleUsePack = useCallback(
    async (pack: Pack) => {
      await loadPackIntoRecognition(pack, true)
    },
    [loadPackIntoRecognition],
  )

  const deepLinkedPack = useMemo(
    () => resolveDeepLinkedPack(search, manifest, scenarioId),
    [manifest, scenarioId, search],
  )

  useEffect(() => {
    if (!deepLinkedPack) return
    const key = `${scenarioId}:${deepLinkedPack.id}:${manifest.packs.length}`
    if (appliedDeepLinkRef.current === key) return
    appliedDeepLinkRef.current = key
    // Preselect pack in drop zone without auto-starting a simulation run
    void loadPackIntoRecognition(deepLinkedPack, false)
  }, [deepLinkedPack, loadPackIntoRecognition, manifest.packs.length, scenarioId])

  const highlightedPackId = recognition?.recognized[0]?.pack.id ?? deepLinkedPack?.id ?? null

  const handleBrowsePacks = () => {
    const isDesktop =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(min-width: 900px)').matches

    if (isDesktop) {
      desktopFirstPackRef.current?.focus()
      return
    }
    setMobileDrawerOpen(true)
  }

  return (
    <section className="mx-auto w-full max-w-6xl px-5 py-10 sm:px-8 sm:py-14">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line pb-6">
        <div>
          <p className="mono-label text-muted">{demoCopy.hubTitle}</p>
          <h1 className="headline-lg mt-1 text-[clamp(1.85rem,4vw,3rem)]">{scenarioDef.title}</h1>
        </div>

        <DemoTabs />
      </div>

      <div className="mt-8 grid grid-cols-1 items-start gap-6 min-[900px]:grid-cols-[300px_1fr]">
        <DocsSidebar
          scenario={scenarioId}
          packs={manifest.packs}
          highlightedPackId={highlightedPackId}
          manifestError={manifestError}
          onUsePack={handleUsePack}
          resolveFileBytes={resolveFileBytes}
          resolveDownloadUrl={resolveDownloadUrl}
          mobileOpen={mobileDrawerOpen}
          onMobileOpenChange={setMobileDrawerOpen}
          desktopFirstPackRef={desktopFirstPackRef}
          mobileFirstPackRef={mobileFirstPackRef}
        />

        {/* Dark Stage Main Panel */}
        <div className="card-surface min-w-0 space-y-5 bg-stage p-4 text-stage-ink sm:p-6">
          <ConceptBanner banner={scenarioDef.banner} bannerNote={scenarioDef.bannerNote} />

          <DropZone
            recognition={recognition}
            canRun={acceptedInput !== null}
            status={engine.status}
            onFilesSelected={handleFilesSelected}
            onRun={() => void engine.start()}
            onClear={() => {
              setRecognition(null)
              engine.restart()
            }}
          />

          {engine.status === 'unrecognised' ? (
            <UnrecognisedPanel onBrowsePacks={handleBrowsePacks} />
          ) : null}

          {rejectionMessage ? (
            <div
              role="alert"
              className="rounded-2xl border border-caution/70 bg-caution/10 p-4 text-xs text-stage-ink"
            >
              <p className="font-mono font-medium text-caution">Cannot run yet</p>
              <p className="mt-1 leading-relaxed text-stage-ink/90">{rejectionMessage}</p>
            </div>
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <RunControls
              status={engine.status}
              canRun={acceptedInput !== null}
              speed={engine.speed}
              onRun={() => void engine.start()}
              onPause={engine.pause}
              onResume={engine.resume}
              onRestart={engine.restart}
              onSpeedChange={engine.setSpeed}
              onSkipToResult={() => void engine.skipToResult()}
            />

            <UnderTheHoodToggle enabled={showActors} onToggle={setShowActors} />
          </div>

          <PipelineStrip
            steps={scenarioDef.steps}
            stepStatuses={engine.stepStatuses}
            showActors={showActors}
          />

          {engine.status === 'error' && engine.errorMessage ? (
            <div role="alert" className="rounded-2xl border border-risk bg-risk/10 p-4 text-xs">
              <strong className="text-risk">Step failed ({engine.errorStepId}):</strong>{' '}
              {engine.errorMessage}
            </div>
          ) : null}

          {renderResult ? (
            <div>
              {renderResult({
                status: engine.status,
                state: engine.state,
                input: engine.input,
                stepStatuses: engine.stepStatuses,
                rerunLive: engine.rerunLive,
                appendLog: engine.appendLog,
                manifest,
              })}
            </div>
          ) : null}

          <AuditTrail
            log={engine.log}
            status={engine.status}
            currentStepIndex={engine.currentStepIndex}
            steps={scenarioDef.steps}
          />
        </div>
      </div>
    </section>
  )
}
