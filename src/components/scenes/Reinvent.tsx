import { useCallback, useEffect, useRef, useState } from 'react'
import { SplitReveal } from '@/components/ui/SplitReveal'
import {
  avoidFlow,
  avoidFootnote,
  reinventCopy,
  stages,
  todayFlow,
  todayFootnote,
  type AvoidFlowStep,
  type TodayFlowStep,
} from '@/data/underwritingFlow'
import { useReducedMotion } from '@/hooks/useReducedMotion'
import { gsap, ScrollTrigger, useGSAP } from '@/lib/gsap'
import { getLenis } from '@/lib/lenis'

const RISK_HEX = '#FF4B3A'
const VERIFIED_HEX = '#18A957'
const SNAP_THRESHOLD = 12

function getSliderValueText(value: number): string {
  if (value <= 10) return 'Today'
  if (value >= 90) return 'With Avoid'
  return 'Between'
}

function TodayStepCard({ step, index }: { step: TodayFlowStep; index: number }) {
  return (
    <div className="flex flex-col justify-between rounded-2xl border border-line bg-paper p-3.5 sm:p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="mono-label text-[0.6875rem] text-muted">0{index + 1}</span>
        {step.actor !== 'none' ? (
          <span className="mono-label rounded-full border border-line px-2 py-0.5 text-[0.625rem] text-muted">
            {step.actor}
          </span>
        ) : null}
      </div>
      <p className="mt-3 text-sm font-medium leading-snug text-ink sm:text-base">{step.title}</p>
    </div>
  )
}

function AvoidStepCard({ step, index }: { step: AvoidFlowStep; index: number }) {
  return (
    <div className="flex flex-col justify-between rounded-2xl border border-verified bg-paper p-3.5 sm:p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="mono-label inline-flex items-center gap-1.5 text-[0.6875rem] text-ink">
          <span aria-hidden="true" className="inline-block h-2 w-2 rounded-full bg-verified" />0
          {index + 1}
        </span>
        <div className="flex items-center gap-1">
          {step.note ? (
            <span className="mono-label rounded-full border border-line px-1.5 py-0.5 text-[0.625rem] text-muted">
              {step.note}
            </span>
          ) : null}
          {step.actor !== 'none' ? (
            <span className="mono-label rounded-full border border-verified px-2 py-0.5 text-[0.625rem] text-ink">
              {step.actor}
            </span>
          ) : null}
        </div>
      </div>
      <div className="mt-3">
        <p className="text-sm font-medium leading-snug text-ink sm:text-base">{step.title}</p>
        {step.subLabel ? (
          <p className="mt-1 font-mono text-[0.6875rem] leading-tight text-muted">
            {step.subLabel}
          </p>
        ) : null}
      </div>
    </div>
  )
}

export function Reinvent() {
  const sectionRef = useRef<HTMLElement>(null)
  const headlineTlRef = useRef<gsap.core.Timeline | null>(null)
  const prefersReducedMotion = useReducedMotion()

  const [sliderValue, setSliderValue] = useState(0)
  const hasInteractedRef = useRef(false)
  const isDraggingRef = useRef(false)

  // Track refs (Desktop + Mobile)
  const trackWrapRef = useRef<HTMLDivElement>(null)
  const dTrackLineRef = useRef<SVGLineElement>(null)
  const dNodeRefs = useRef<(HTMLSpanElement | null)[]>([])
  const dRebuiltNodeRef = useRef<HTMLSpanElement>(null)
  const dRebuiltPulseRef = useRef<HTMLSpanElement>(null)
  const dRebuiltBadgeRef = useRef<HTMLSpanElement>(null)
  const mRebuiltNodeRef = useRef<HTMLSpanElement>(null)
  const mRebuiltPulseRef = useRef<HTMLSpanElement>(null)
  const mRebuiltBadgeRef = useRef<HTMLSpanElement>(null)
  const summaryLineRef = useRef<HTMLParagraphElement>(null)

  // Compare card refs
  const cardRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const avoidMaskRef = useRef<HTMLDivElement>(null)
  const avoidInnerRef = useRef<HTMLDivElement>(null)
  const dividerTrackRef = useRef<HTMLDivElement>(null)
  const handleRef = useRef<HTMLButtonElement>(null)
  const todayLabelRef = useRef<HTMLSpanElement>(null)
  const avoidLabelRef = useRef<HTMLSpanElement>(null)
  const rangeRef = useRef<HTMLInputElement>(null)

  // GSAP animation controllers
  const sliderProxyRef = useRef({ v: 0 })
  const quickToRef = useRef<((val: number) => gsap.core.Tween) | null>(null)
  const settersRef = useRef<{
    maskX?: (val: number) => void
    innerX?: (val: number) => void
    dividerX?: (val: number) => void
    todayOp?: (val: number) => void
    avoidOp?: (val: number) => void
    nodeBg?: ((val: string) => void)[]
    pulseOp?: ((val: number) => void)[]
  }>({})
  const trackPulseRef = useRef<gsap.core.Tween | null>(null)
  const nudgeTlRef = useRef<gsap.core.Timeline | null>(null)
  const handleIdleRef = useRef<gsap.core.Tween | null>(null)

  const unchangedCount = stages.filter((stage) => !stage.rebuilt).length
  const rebuiltCount = stages.filter((stage) => stage.rebuilt).length

  const applyVisualValue = useCallback(
    (rawValue: number) => {
      const v = Math.min(100, Math.max(0, rawValue))
      const t = v / 100
      const color = gsap.utils.interpolate(RISK_HEX, VERIFIED_HEX, t)
      const setters = settersRef.current

      if (setters.maskX && setters.innerX) {
        setters.maskX(v - 100)
        setters.innerX(100 - v)
      } else if (avoidMaskRef.current && avoidInnerRef.current) {
        gsap.set(avoidMaskRef.current, { xPercent: v - 100 })
        gsap.set(avoidInnerRef.current, { xPercent: 100 - v })
      }

      if (setters.dividerX) {
        setters.dividerX(v - 100)
      } else if (dividerTrackRef.current) {
        gsap.set(dividerTrackRef.current, { xPercent: v - 100 })
      }

      if (setters.todayOp) {
        setters.todayOp(1 - t * 0.4)
      } else if (todayLabelRef.current) {
        gsap.set(todayLabelRef.current, { opacity: 1 - t * 0.4 })
      }

      if (setters.avoidOp) {
        setters.avoidOp(0.6 + t * 0.4)
      } else if (avoidLabelRef.current) {
        gsap.set(avoidLabelRef.current, { opacity: 0.6 + t * 0.4 })
      }

      if (rangeRef.current) {
        rangeRef.current.style.setProperty('--slider-progress', `${v}%`)
      }

      if (setters.nodeBg?.length) {
        for (const fn of setters.nodeBg) fn(color)
      } else {
        const rebuiltNodes = [dRebuiltNodeRef.current, mRebuiltNodeRef.current].filter(
          Boolean,
        ) as HTMLSpanElement[]
        if (rebuiltNodes.length > 0) gsap.set(rebuiltNodes, { backgroundColor: color })
      }

      const pulseStrength = Math.max(0, 1 - v / 35)
      if (setters.pulseOp?.length) {
        for (const fn of setters.pulseOp) fn(pulseStrength)
      } else {
        const pulseEls = [dRebuiltPulseRef.current, mRebuiltPulseRef.current].filter(
          Boolean,
        ) as HTMLSpanElement[]
        if (pulseEls.length > 0) gsap.set(pulseEls, { opacity: pulseStrength })
      }

      if (trackPulseRef.current) {
        if (v >= 35) {
          trackPulseRef.current.pause()
        } else if (!prefersReducedMotion) {
          trackPulseRef.current.play()
        }
      }
    },
    [prefersReducedMotion],
  )

  const stopNudgeAndIdle = useCallback(() => {
    hasInteractedRef.current = true
    if (nudgeTlRef.current) {
      nudgeTlRef.current.kill()
      nudgeTlRef.current = null
    }
    if (handleIdleRef.current) {
      handleIdleRef.current.kill()
      handleIdleRef.current = null
      if (handleRef.current) {
        gsap.set(handleRef.current, { scale: 1 })
      }
    }
  }, [])

  const updateSlider = useCallback(
    (nextVal: number, { userInitiated = true, immediate = false } = {}) => {
      const clamped = Math.min(100, Math.max(0, nextVal))
      if (userInitiated) {
        stopNudgeAndIdle()
      }

      const rounded = Math.round(clamped)
      setSliderValue((prev) => (prev === rounded ? prev : rounded))

      if (prefersReducedMotion || immediate || !quickToRef.current) {
        sliderProxyRef.current.v = clamped
        applyVisualValue(clamped)
        return
      }

      quickToRef.current(clamped)
    },
    [applyVisualValue, prefersReducedMotion, stopNudgeAndIdle],
  )

  useEffect(() => {
    applyVisualValue(0)
  }, [applyVisualValue])

  useGSAP(
    () => {
      if (!sectionRef.current) return

      if (prefersReducedMotion) {
        applyVisualValue(sliderProxyRef.current.v)
        if (dTrackLineRef.current) gsap.set(dTrackLineRef.current, { drawSVG: '0% 100%' })
        dNodeRefs.current.forEach((node) => {
          if (node) gsap.set(node, { scale: 1, opacity: 1 })
        })
        if (dRebuiltBadgeRef.current) gsap.set(dRebuiltBadgeRef.current, { opacity: 1, y: 0 })
        if (mRebuiltBadgeRef.current) gsap.set(mRebuiltBadgeRef.current, { opacity: 1, y: 0 })
        if (summaryLineRef.current) gsap.set(summaryLineRef.current, { opacity: 1, y: 0 })
        return
      }

      // Pre-compile quickSetters so drag/quickTo frames allocate zero gsap.set tweens
      const rebuiltNodes = [dRebuiltNodeRef.current, mRebuiltNodeRef.current].filter(
        Boolean,
      ) as HTMLSpanElement[]
      const pulseTargets = [dRebuiltPulseRef.current, mRebuiltPulseRef.current].filter(
        Boolean,
      ) as HTMLSpanElement[]

      settersRef.current = {
        maskX: avoidMaskRef.current
          ? (gsap.quickSetter(avoidMaskRef.current, 'xPercent') as (val: number) => void)
          : undefined,
        innerX: avoidInnerRef.current
          ? (gsap.quickSetter(avoidInnerRef.current, 'xPercent') as (val: number) => void)
          : undefined,
        dividerX: dividerTrackRef.current
          ? (gsap.quickSetter(dividerTrackRef.current, 'xPercent') as (val: number) => void)
          : undefined,
        todayOp: todayLabelRef.current
          ? (gsap.quickSetter(todayLabelRef.current, 'opacity') as (val: number) => void)
          : undefined,
        avoidOp: avoidLabelRef.current
          ? (gsap.quickSetter(avoidLabelRef.current, 'opacity') as (val: number) => void)
          : undefined,
        nodeBg: rebuiltNodes.map(
          (el) => gsap.quickSetter(el, 'backgroundColor') as (val: string) => void,
        ),
        pulseOp: pulseTargets.map((el) => gsap.quickSetter(el, 'opacity') as (val: number) => void),
      }

      // Single quickTo controller driving wipe, labels, and node color
      quickToRef.current = gsap.quickTo(sliderProxyRef.current, 'v', {
        duration: 0.16,
        ease: 'power2.out',
        onUpdate: () => {
          applyVisualValue(sliderProxyRef.current.v)
        },
      })

      // Track pulse ring animation
      if (pulseTargets.length > 0) {
        trackPulseRef.current = gsap.fromTo(
          pulseTargets,
          { scale: 1, opacity: 0.7 },
          {
            scale: 2.2,
            opacity: 0,
            duration: 1.5,
            repeat: -1,
            ease: 'power1.out',
            paused: true,
          },
        )
      }

      // Track entry animation (once at ~65%)
      const mm = gsap.matchMedia()
      mm.add('(min-width: 640px)', () => {
        const line = dTrackLineRef.current
        const nodes = dNodeRefs.current.filter(Boolean) as HTMLSpanElement[]
        const rebuiltNode = dRebuiltNodeRef.current
        const rebuiltBadge = dRebuiltBadgeRef.current

        if (!line || nodes.length === 0 || !rebuiltNode || !rebuiltBadge) return

        gsap.set(line, { drawSVG: '0% 0%' })
        gsap.set(nodes, { scale: 0, opacity: 0 })
        gsap.set(rebuiltNode, { scale: 0.6, opacity: 0 })
        gsap.set(rebuiltBadge, { opacity: 0, y: 6 })
        if (summaryLineRef.current) gsap.set(summaryLineRef.current, { opacity: 0, y: 10 })

        const entryTl = gsap.timeline({
          scrollTrigger: {
            trigger: sectionRef.current,
            start: 'top 65%',
            once: true,
          },
          onStart: () => {
            headlineTlRef.current?.play(0)
          },
        })

        entryTl
          .to(line, { drawSVG: '0% 100%', duration: 0.9, ease: 'power2.out' }, 0)
          .to(
            nodes,
            { scale: 1, opacity: 1, duration: 0.35, stagger: 0.06, ease: 'back.out(1.6)' },
            0.25,
          )
          .to(rebuiltNode, { scale: 1.25, opacity: 1, duration: 0.45, ease: 'back.out(1.8)' }, 0.85)
          .to(rebuiltBadge, { opacity: 1, y: 0, duration: 0.4, ease: 'power2.out' }, 1.0)
          .add(() => {
            if (sliderProxyRef.current.v < 35) {
              trackPulseRef.current?.play(0)
            }
          }, 1.05)

        if (summaryLineRef.current) {
          entryTl.to(
            summaryLineRef.current,
            { opacity: 1, y: 0, duration: 0.5, ease: 'power2.out' },
            1.0,
          )
        }

        return () => {
          entryTl.kill()
        }
      })

      mm.add('(max-width: 639px)', () => {
        const mobileEntry = ScrollTrigger.create({
          trigger: sectionRef.current,
          start: 'top 65%',
          once: true,
          onEnter: () => {
            headlineTlRef.current?.play(0)
            if (sliderProxyRef.current.v < 35) {
              trackPulseRef.current?.play(0)
            }
          },
        })
        return () => mobileEntry.kill()
      })

      // Compare card nudge (0 -> ~40 -> 0 once on entry unless user interacted)
      const nudgeTrigger = ScrollTrigger.create({
        trigger: cardRef.current,
        start: 'top 72%',
        once: true,
        onEnter: () => {
          if (hasInteractedRef.current) return

          const nudgeProxy = { v: 0 }
          const nudgeTl = gsap.timeline({
            onComplete: () => {
              if (!hasInteractedRef.current && handleRef.current) {
                handleIdleRef.current = gsap.to(handleRef.current, {
                  scale: 1.1,
                  duration: 1.1,
                  repeat: -1,
                  yoyo: true,
                  ease: 'sine.inOut',
                })
              }
            },
          })

          nudgeTl
            .to(nudgeProxy, {
              v: 40,
              duration: 0.75,
              ease: 'power2.inOut',
              onUpdate: () => {
                if (hasInteractedRef.current) return
                sliderProxyRef.current.v = nudgeProxy.v
                applyVisualValue(nudgeProxy.v)
                setSliderValue(Math.round(nudgeProxy.v))
              },
            })
            .to(nudgeProxy, {
              v: 0,
              duration: 0.85,
              ease: 'power2.inOut',
              onUpdate: () => {
                if (hasInteractedRef.current) return
                sliderProxyRef.current.v = nudgeProxy.v
                applyVisualValue(nudgeProxy.v)
                setSliderValue(Math.round(nudgeProxy.v))
              },
            })

          nudgeTlRef.current = nudgeTl
        },
      })

      return () => {
        mm.revert()
        nudgeTrigger.kill()
        nudgeTlRef.current?.kill()
        handleIdleRef.current?.kill()
        trackPulseRef.current?.kill()
        quickToRef.current = null
      }
    },
    {
      scope: sectionRef,
      dependencies: [prefersReducedMotion, applyVisualValue],
      revertOnUpdate: true,
    },
  )

  const getValueFromClientX = (clientX: number): number => {
    const stage = stageRef.current
    if (!stage) return sliderProxyRef.current.v
    const rect = stage.getBoundingClientRect()
    if (rect.width <= 0) return sliderProxyRef.current.v
    return Math.min(100, Math.max(0, ((clientX - rect.left) / rect.width) * 100))
  }

  const handlePointerDown = (event: React.PointerEvent<HTMLElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId)
    isDraggingRef.current = true
    getLenis()?.stop()
    const next = getValueFromClientX(event.clientX)
    updateSlider(next, { userInitiated: true })
  }

  const handlePointerMove = (event: React.PointerEvent<HTMLElement>) => {
    if (!isDraggingRef.current) return
    const next = getValueFromClientX(event.clientX)
    updateSlider(next, { userInitiated: true })
  }

  const finishPointerInteraction = (event: React.PointerEvent<HTMLElement>) => {
    if (!isDraggingRef.current) return
    isDraggingRef.current = false
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
    getLenis()?.start()

    const current = getValueFromClientX(event.clientX)
    if (current <= SNAP_THRESHOLD) {
      updateSlider(0, { userInitiated: true })
    } else if (current >= 100 - SNAP_THRESHOLD) {
      updateSlider(100, { userInitiated: true })
    }
  }

  const handleKeyStep = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    let next: number | null = null
    if (event.key === 'ArrowRight' || event.key === 'ArrowUp') {
      next = Math.min(100, sliderValue + 5)
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') {
      next = Math.max(0, sliderValue - 5)
    } else if (event.key === 'Home') {
      next = 0
    } else if (event.key === 'End') {
      next = 100
    }

    if (next !== null) {
      event.preventDefault()
      updateSlider(next, { userInitiated: true })
    }
  }

  const isAvoidDominant = sliderValue >= 50

  return (
    <section
      ref={sectionRef}
      id="reinvent"
      data-scene-id="reinvent"
      aria-labelledby="reinvent-heading"
      className="flex min-h-[100svh] w-full flex-col justify-center border-b border-line bg-paper px-5 py-24 text-ink sm:px-8 md:px-12 lg:px-16"
    >
      <div className="mx-auto w-full max-w-6xl">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <SplitReveal
            as="h2"
            id="reinvent-heading"
            trigger={prefersReducedMotion ? 'mount' : 'manual'}
            text="Same industry. One step rebuilt."
            duration={0.6}
            stagger={0.05}
            onTimeline={(tl) => {
              headlineTlRef.current = tl
            }}
            className="headline-lg"
          >
            Same industry. One step <span className="accent-word">rebuilt</span>.
          </SplitReveal>

          <span className="mono-label rounded-full border border-line px-3 py-1 text-[0.6875rem] text-muted">
            {reinventCopy.cornerLabel}
          </span>
        </div>

        {/* Accessible list conveying stage order */}
        <ol className="visually-hidden">
          {stages.map((stage) => (
            <li key={stage.id}>
              {stage.label}
              {stage.rebuilt ? ' (rebuilt)' : ' (unchanged)'}
            </li>
          ))}
        </ol>

        {/* A) Journey Track: Desktop Horizontal (>= 640px) */}
        <div ref={trackWrapRef} aria-hidden="true" className="mt-12 hidden sm:block">
          <div className="relative mx-auto w-full max-w-5xl px-6 pt-8 pb-10">
            <div className="relative h-6 w-full">
              <svg viewBox="0 0 1000 20" className="block h-full w-full overflow-visible">
                <line
                  ref={dTrackLineRef}
                  x1="0"
                  y1="10"
                  x2="1000"
                  y2="10"
                  stroke="var(--color-line)"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
              </svg>

              {stages.map((stage, idx) => {
                const pct = (idx / (stages.length - 1)) * 100
                if (stage.rebuilt) {
                  return (
                    <div
                      key={stage.id}
                      style={{ left: `${pct}%`, top: '50%' }}
                      className="absolute -translate-x-1/2 -translate-y-1/2"
                    >
                      <span
                        ref={dRebuiltBadgeRef}
                        className="mono-label absolute bottom-7 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border border-line bg-paper px-2.5 py-0.5 text-[0.6875rem] text-ink"
                      >
                        {reinventCopy.rebuiltBadge}
                      </span>
                      <span
                        ref={dRebuiltPulseRef}
                        className="pointer-events-none absolute -inset-1.5 rounded-full border-2 border-risk"
                      />
                      <span
                        ref={dRebuiltNodeRef}
                        className="relative z-10 flex h-6 w-6 items-center justify-center rounded-full bg-risk text-[11px] font-bold text-paper"
                      >
                        {isAvoidDominant ? '✓' : '!'}
                      </span>
                      <span className="mono-label absolute top-8 left-1/2 -translate-x-1/2 whitespace-nowrap text-ink">
                        {stage.label}
                      </span>
                    </div>
                  )
                }

                return (
                  <div
                    key={stage.id}
                    style={{ left: `${pct}%`, top: '50%' }}
                    className="absolute -translate-x-1/2 -translate-y-1/2"
                  >
                    <span
                      ref={(el) => {
                        dNodeRefs.current[idx] = el
                      }}
                      className="block h-2.5 w-2.5 rounded-full bg-muted"
                    />
                    <span className="mono-label absolute top-7 left-1/2 -translate-x-1/2 whitespace-nowrap text-[0.6875rem] text-muted">
                      {stage.label}
                    </span>
                  </div>
                )
              })}
            </div>
          </div>
        </div>

        {/* A) Journey Track: Mobile Vertical List (< 640px) */}
        <div aria-hidden="true" className="relative mt-8 pl-6 sm:hidden">
          <span className="absolute top-3 bottom-3 left-2.5 w-px bg-line" />
          <div className="space-y-2.5">
            {stages.map((stage) =>
              stage.rebuilt ? (
                <div
                  key={stage.id}
                  className="relative flex items-center justify-between rounded-xl border border-line bg-paper px-3 py-2"
                >
                  <span className="relative -ml-6 mr-3 inline-flex h-5 w-5 shrink-0 items-center justify-center">
                    <span
                      ref={mRebuiltPulseRef}
                      className="pointer-events-none absolute -inset-1 rounded-full border border-risk"
                    />
                    <span
                      ref={mRebuiltNodeRef}
                      className="relative z-10 flex h-5 w-5 items-center justify-center rounded-full bg-risk text-[10px] font-bold text-paper"
                    >
                      {isAvoidDominant ? '✓' : '!'}
                    </span>
                  </span>
                  <span className="mono-label flex-1 text-ink">{stage.label}</span>
                  <span
                    ref={mRebuiltBadgeRef}
                    className="mono-label rounded-full border border-line px-2 py-0.5 text-[0.625rem] text-ink"
                  >
                    {reinventCopy.rebuiltBadge}
                  </span>
                </div>
              ) : (
                <div key={stage.id} className="relative flex items-center px-3 py-0.5">
                  <span className="-ml-[1.35rem] mr-4 block h-2 w-2 shrink-0 rounded-full bg-muted" />
                  <span className="mono-label text-[0.6875rem] text-muted">{stage.label}</span>
                </div>
              ),
            )}
          </div>
        </div>

        <p
          ref={summaryLineRef}
          className="accent-word mt-4 text-center text-[clamp(1.35rem,2.6vw,2rem)] text-ink"
        >
          {unchangedCount} steps unchanged. {rebuiltCount} rebuilt.
        </p>

        {/* B) Compare Slider Card */}
        <div ref={cardRef} className="card-surface mt-10 bg-paper p-4 sm:p-6">
          {/* Header Labels + Segmented Toggle */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span
              ref={todayLabelRef}
              className="mono-label inline-flex items-center gap-1.5 text-ink"
            >
              <span aria-hidden="true" className="text-risk">
                !
              </span>
              {reinventCopy.todayLabel}
            </span>

            <div
              role="group"
              aria-label="Compare underwriting mode"
              className="inline-flex rounded-full border border-line bg-paper p-1"
            >
              <button
                type="button"
                aria-pressed={sliderValue < 50}
                onClick={() => updateSlider(0, { userInitiated: true })}
                className={`min-h-8 rounded-full px-3 py-1 font-mono text-xs transition-colors ${
                  sliderValue < 50 ? 'bg-ink text-paper' : 'text-muted hover:text-ink'
                }`}
              >
                {reinventCopy.todayLabel}
              </button>
              <button
                type="button"
                aria-pressed={sliderValue >= 50}
                onClick={() => updateSlider(100, { userInitiated: true })}
                className={`min-h-8 rounded-full px-3 py-1 font-mono text-xs transition-colors ${
                  sliderValue >= 50 ? 'bg-ink text-paper' : 'text-muted hover:text-ink'
                }`}
              >
                {reinventCopy.avoidLabel}
              </button>
            </div>

            <span
              ref={avoidLabelRef}
              className="mono-label inline-flex items-center gap-1.5 text-ink"
            >
              <span aria-hidden="true" className="text-verified">
                ✓
              </span>
              {reinventCopy.avoidLabel}
            </span>
          </div>

          {/* Comparison Wipe Stage */}
          <div className="relative mt-5">
            <div
              ref={stageRef}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={finishPointerInteraction}
              onPointerCancel={finishPointerInteraction}
              style={{ touchAction: 'pan-y' }}
              className="relative overflow-hidden rounded-2xl border border-line bg-paper select-none"
            >
              {/* Layer 1: Today */}
              <div className="w-full p-4 sm:p-6">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-4 sm:gap-4">
                  {todayFlow.map((step, index) => (
                    <TodayStepCard key={step.id} step={step} index={index} />
                  ))}
                </div>
                <p className="mt-4 flex items-center gap-2 font-mono text-xs text-muted">
                  <span aria-hidden="true" className="font-bold text-risk">
                    !
                  </span>
                  <span>{todayFootnote}</span>
                </p>
              </div>

              {/* Layer 2: With Avoid (transform-only wipe via overflow-hidden + counter-translate) */}
              <div
                ref={avoidMaskRef}
                aria-hidden={sliderValue === 0}
                className="pointer-events-none absolute inset-0 overflow-hidden bg-paper"
              >
                <div ref={avoidInnerRef} className="h-full w-full p-4 sm:p-6">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-4 sm:gap-4">
                    {avoidFlow.map((step, index) => (
                      <AvoidStepCard key={step.id} step={step} index={index} />
                    ))}
                  </div>
                  <p className="mt-4 flex items-center gap-2 font-mono text-xs text-ink">
                    <span aria-hidden="true" className="font-bold text-verified">
                      ✓
                    </span>
                    <span>{avoidFootnote}</span>
                  </p>
                </div>
              </div>
            </div>

            {/* Draggable Vertical Divider + Handle (outside overflow-hidden so handle never clips) */}
            <div className="pointer-events-none absolute inset-0">
              <div ref={dividerTrackRef} className="relative h-full w-full">
                <div className="absolute inset-y-0 right-0 flex w-0 flex-col items-center justify-center">
                  <span aria-hidden="true" className="h-full w-px bg-ink" />
                  <button
                    ref={handleRef}
                    type="button"
                    aria-label="Drag comparison handle"
                    style={{ touchAction: 'none' }}
                    onKeyDown={handleKeyStep}
                    onPointerDown={(event) => {
                      event.stopPropagation()
                      handlePointerDown(event)
                    }}
                    onPointerMove={handlePointerMove}
                    onPointerUp={finishPointerInteraction}
                    onPointerCancel={finishPointerInteraction}
                    className="pointer-events-auto absolute flex h-8 w-8 cursor-ew-resize items-center justify-center rounded-full border-2 border-paper bg-ink font-mono text-xs text-paper shadow-md sm:h-9 sm:w-9"
                  >
                    ↔
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Native Accessible Range Input */}
          <div className="mt-5">
            <input
              ref={rangeRef}
              type="range"
              min={0}
              max={100}
              step={1}
              value={sliderValue}
              aria-label="Compare underwriting today and with Avoid"
              aria-valuetext={getSliderValueText(sliderValue)}
              onChange={(event) => {
                updateSlider(Number(event.target.value), { userInitiated: true })
              }}
              className="avoid-range"
            />
          </div>
        </div>

        <p
          data-testid="reinvent-evidence-note"
          className="accent-word mx-auto mt-6 max-w-3xl text-center text-lg text-ink/85 sm:text-xl"
        >
          {reinventCopy.evidenceNote}
        </p>

        <p className="accent-word mt-4 text-center text-[clamp(1.35rem,2.6vw,2rem)] text-ink">
          {reinventCopy.closingLine}
        </p>
      </div>
    </section>
  )
}
