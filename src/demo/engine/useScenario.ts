import { useCallback, useEffect, useRef, useState } from 'react'
import {
  createScenarioRunner,
  type ScenarioRunner,
  type ScenarioSnapshot,
} from '@/demo/engine/runner'
import type { AuditEntry, ScenarioDef } from '@/demo/types'
import { useReducedMotion } from '@/hooks/useReducedMotion'

export function useScenario<I, S>(
  def: ScenarioDef<I, S>,
  input: I | null,
  options?: { unrecognised?: boolean },
) {
  const prefersReducedMotion = useReducedMotion()
  const runnerRef = useRef<ScenarioRunner<I, S> | null>(null)

  const [snapshot, setSnapshot] = useState<ScenarioSnapshot<I, S>>(() => {
    const initialRunner = createScenarioRunner(def, {
      reducedMotion: prefersReducedMotion,
    })
    const initialSnapshot = initialRunner.getSnapshot()
    initialRunner.destroy()
    return initialSnapshot
  })

  useEffect(() => {
    const runner = createScenarioRunner(def, {
      reducedMotion: prefersReducedMotion,
      onChange: (next) => setSnapshot(next),
    })
    runnerRef.current = runner

    const microtask = Promise.resolve().then(() => {
      if (runnerRef.current === runner) {
        setSnapshot(runner.getSnapshot())
      }
    })
    void microtask

    return () => {
      runner.destroy()
      if (runnerRef.current === runner) {
        runnerRef.current = null
      }
    }
    // reducedMotion is synced in its own effect below so toggling it doesn't destroy a run.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [def])

  useEffect(() => {
    runnerRef.current?.setReducedMotion(prefersReducedMotion)
  }, [prefersReducedMotion])

  const unrecognised = options?.unrecognised

  useEffect(() => {
    runnerRef.current?.setInput(input, { unrecognised })
  }, [input, unrecognised])

  const start = useCallback(() => runnerRef.current?.start() ?? Promise.resolve(), [])
  const pause = useCallback(() => runnerRef.current?.pause(), [])
  const resume = useCallback(() => runnerRef.current?.resume(), [])
  const restart = useCallback(() => runnerRef.current?.restart(), [])
  const setSpeed = useCallback((speed: 1 | 2) => runnerRef.current?.setSpeed(speed), [])
  const skipToResult = useCallback(() => runnerRef.current?.skipToResult() ?? Promise.resolve(), [])
  const rerunLive = useCallback(
    (overrides: Partial<I> | ((prev: I) => I)) =>
      runnerRef.current?.rerunLive(overrides) ?? Promise.resolve(),
    [],
  )
  const appendLog = useCallback(
    (entry: Omit<AuditEntry, 'atMs'> & { atMs?: number }) => runnerRef.current?.appendLog(entry),
    [],
  )

  return {
    ...snapshot,
    start,
    pause,
    resume,
    restart,
    setSpeed,
    skipToResult,
    rerunLive,
    appendLog,
  }
}
