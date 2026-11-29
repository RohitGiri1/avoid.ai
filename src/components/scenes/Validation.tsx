import { useEffect, useId, useRef, useState } from 'react'
import { SplitReveal } from '@/components/ui/SplitReveal'
import {
  getConsentedVoices,
  getValidationGateCriteria,
  validationCopy,
  validationSteps,
  validationUnknowns,
  validationVoices,
  type ValidationStep,
  type ValidationStepId,
  type ValidationVoice,
} from '@/data/validation'
import { useReducedMotion } from '@/hooks/useReducedMotion'
import { ScrollTrigger, useGSAP } from '@/lib/gsap'
import { scrollToElement } from '@/lib/lenis'

export interface ValidationProps {
  selectedStepId?: ValidationStepId
  onSelectStep?: (stepId: ValidationStepId) => void
  focusRequest?: { stepId: ValidationStepId; nonce: number } | null
  voices?: readonly ValidationVoice[]
}

function StepDetailBody({
  step,
  gateCriteria,
  onJumpToLadder,
}: {
  step: ValidationStep
  gateCriteria: readonly string[]
  onJumpToLadder: () => void
}) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="mono-label text-[0.6875rem] text-ink/70">Step 0{step.n}</span>
          <h3 className="mt-0.5 font-sans text-2xl font-semibold tracking-tight text-ink">
            {step.title}
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="mono-label rounded-full border border-line bg-[#f2efe8] px-3 py-1 text-[0.6875rem] text-ink">
            {validationCopy.statusLabel}
          </span>
          {step.target ? (
            <span
              data-testid={`validation-target-${step.id}`}
              className="mono-label inline-flex items-center gap-2 rounded-full border border-line bg-paper px-3 py-1 text-[0.6875rem] text-ink"
            >
              <span>
                {validationCopy.targetLabel}: {step.target.value} {step.target.unit}
              </span>
              <span className="rounded-full border border-caution bg-caution/15 px-2 py-0.5 text-[0.6rem] text-ink">
                {validationCopy.planBadge}
              </span>
            </span>
          ) : null}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 border-t border-line pt-4 sm:grid-cols-2">
        <div className="rounded-xl border border-line bg-[#f2efe8] p-4">
          <p className="mono-label text-[0.6875rem] text-ink/70">{validationCopy.doesLabel}</p>
          <p className="mt-1.5 text-sm leading-relaxed text-ink">{step.does}</p>
        </div>

        <div className="rounded-xl border border-line bg-[#f2efe8] p-4">
          <p className="mono-label text-[0.6875rem] text-ink/70">{validationCopy.measureLabel}</p>
          <p className="mt-1.5 text-sm leading-relaxed text-ink">{step.measure}</p>
        </div>

        <div className="rounded-xl border border-line bg-[#f2efe8] p-4">
          <p className="mono-label text-[0.6875rem] text-ink/70">{validationCopy.successLabel}</p>
          <p className="mt-1.5 text-sm leading-relaxed text-ink">{step.successLooksLike}</p>
        </div>

        <div className="rounded-xl border border-line bg-[#f2efe8] p-4">
          <p className="mono-label text-[0.6875rem] text-ink/70">{validationCopy.ifWrongLabel}</p>
          <p className="mt-1.5 text-sm leading-relaxed text-ink">{step.ifWrong}</p>
        </div>
      </div>

      {step.note ? (
        <p className="mono-label text-xs text-ink/80" data-testid={`validation-note-${step.id}`}>
          {step.note}
        </p>
      ) : null}

      {step.id === 'decide' && gateCriteria.length > 0 ? (
        <div
          className="rounded-xl border border-line bg-[#f2efe8] p-4 sm:p-5"
          data-testid="validation-decide-criteria"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="mono-label text-[0.6875rem] text-ink">
              {validationCopy.gateCriteriaTitle}
            </p>
            <button
              type="button"
              onClick={onJumpToLadder}
              className="mono-label text-[0.6875rem] text-ink underline underline-offset-4 hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
            >
              {validationCopy.gateCriteriaLinkLabel}
            </button>
          </div>
          <ul className="mt-3 space-y-2.5">
            {gateCriteria.map((criterion) => (
              <li
                key={criterion}
                className="flex items-start gap-2.5 text-sm leading-snug text-ink"
              >
                <span
                  aria-hidden="true"
                  className="mt-0.5 inline-block h-4 w-4 shrink-0 rounded border border-ink/45 bg-paper"
                />
                <span>{criterion}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  )
}

export function Validation({
  selectedStepId,
  onSelectStep,
  focusRequest,
  voices = validationVoices,
}: ValidationProps) {
  const sectionRef = useRef<HTMLElement | null>(null)
  const headlineTlRef = useRef<gsap.core.Timeline | null>(null)
  const tabRefs = useRef<Record<ValidationStepId, HTMLButtonElement | null>>({
    discovery: null,
    benchmark: null,
    shadow: null,
    security: null,
    decide: null,
  })
  const accordionRefs = useRef<Record<ValidationStepId, HTMLButtonElement | null>>({
    discovery: null,
    benchmark: null,
    shadow: null,
    security: null,
    decide: null,
  })

  const prefersReducedMotion = useReducedMotion()
  const headingId = useId()
  const desktopPanelId = useId()

  const [internalStepId, setInternalStepId] = useState<ValidationStepId>('discovery')
  const activeStepId = selectedStepId ?? internalStepId

  const selectStep = (stepId: ValidationStepId) => {
    setInternalStepId(stepId)
    onSelectStep?.(stepId)
  }

  const activeStep = validationSteps.find((s) => s.id === activeStepId) ?? validationSteps[0]
  const gateCriteria = getValidationGateCriteria()
  const consentedVoices = getConsentedVoices(voices)

  useGSAP(
    () => {
      const section = sectionRef.current
      if (!section || prefersReducedMotion) return

      const entryTrigger = ScrollTrigger.create({
        trigger: section,
        start: 'top 68%',
        once: true,
        onEnter: () => {
          headlineTlRef.current?.play(0)
        },
      })

      return () => {
        entryTrigger.kill()
      }
    },
    { scope: sectionRef, dependencies: [prefersReducedMotion], revertOnUpdate: true },
  )

  useEffect(() => {
    if (!focusRequest || focusRequest.nonce === 0) return
    const targetId = focusRequest.stepId
    const frameId = window.requestAnimationFrame(() => {
      const desktopBtn = tabRefs.current[targetId]
      const mobileBtn = accordionRefs.current[targetId]
      const targetControl = desktopBtn && desktopBtn.offsetParent !== null ? desktopBtn : mobileBtn
      if (!targetControl) return
      scrollToElement(targetControl, prefersReducedMotion)
      targetControl.focus({ preventScroll: true })
    })
    return () => {
      window.cancelAnimationFrame(frameId)
    }
  }, [focusRequest, prefersReducedMotion])

  const focusAndSelectStepFromUnknown = (stepId: ValidationStepId) => {
    selectStep(stepId)
    window.requestAnimationFrame(() => {
      const desktopBtn = tabRefs.current[stepId]
      const mobileBtn = accordionRefs.current[stepId]
      const targetControl = desktopBtn && desktopBtn.offsetParent !== null ? desktopBtn : mobileBtn
      if (targetControl) {
        scrollToElement(targetControl, prefersReducedMotion)
        targetControl.focus({ preventScroll: true })
      }
    })
  }

  const handleTabKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    let nextIndex: number | null = null
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      nextIndex = (index + 1) % validationSteps.length
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      nextIndex = (index - 1 + validationSteps.length) % validationSteps.length
    } else if (event.key === 'Home') {
      nextIndex = 0
    } else if (event.key === 'End') {
      nextIndex = validationSteps.length - 1
    }

    if (nextIndex !== null) {
      event.preventDefault()
      const nextStep = validationSteps[nextIndex]
      if (nextStep) {
        selectStep(nextStep.id)
        tabRefs.current[nextStep.id]?.focus()
      }
    }
  }

  const handleJumpToLadder = () => {
    const ladderEl = document.getElementById('ladder')
    if (ladderEl) {
      scrollToElement(ladderEl, prefersReducedMotion)
    }
  }

  if (!activeStep) return null

  return (
    <section
      ref={sectionRef}
      id="validation"
      data-scene-id="validation"
      aria-labelledby={headingId}
      className="flex min-h-screen w-full flex-col justify-center border-b border-line bg-paper px-5 py-20 text-ink sm:px-8 md:px-12 md:py-24 lg:px-16"
    >
      <div className="mx-auto w-full max-w-6xl">
        <p className="mono-label text-ink/70">{validationCopy.cornerLabel}</p>

        <div className="mt-4 max-w-4xl">
          <SplitReveal
            as="h2"
            id={headingId}
            trigger={prefersReducedMotion ? 'mount' : 'manual'}
            text={`${validationCopy.headlinePrefix}${validationCopy.headlineAccent}${validationCopy.headlineSuffix}`}
            duration={0.6}
            stagger={0.045}
            onTimeline={(tl) => {
              headlineTlRef.current = tl
            }}
            className="headline-lg text-ink"
          >
            {validationCopy.headlinePrefix}
            <span className="font-serif italic text-ink">{validationCopy.headlineAccent}</span>
            {validationCopy.headlineSuffix}
          </SplitReveal>

          <p className="mt-3 max-w-2xl text-base leading-relaxed text-ink/80">
            {validationCopy.subline}
          </p>
        </div>

        {/* A) Desktop Horizontal Stepper Tabs (>= 900px) */}
        <div className="mt-10 hidden min-[900px]:block" data-testid="validation-desktop-stepper">
          <div className="relative">
            {/* Decorative path line */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 right-12 left-12 h-px -translate-y-1/2 bg-line"
            />
            <div
              role="tablist"
              aria-label={validationCopy.tabsAriaLabel}
              className="relative grid grid-cols-5 gap-3"
            >
              {validationSteps.map((step, index) => {
                const isSelected = step.id === activeStep.id
                return (
                  <button
                    key={step.id}
                    ref={(el) => {
                      tabRefs.current[step.id] = el
                    }}
                    id={`validation-tab-${step.id}`}
                    type="button"
                    role="tab"
                    data-testid={`validation-tab-${step.id}`}
                    aria-selected={isSelected}
                    aria-controls={desktopPanelId}
                    tabIndex={isSelected ? 0 : -1}
                    onClick={() => selectStep(step.id)}
                    onKeyDown={(e) => handleTabKeyDown(e, index)}
                    className={`flex flex-col items-start justify-between rounded-2xl border p-4 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink ${
                      isSelected
                        ? 'border-ink bg-ink text-paper'
                        : 'border-line bg-[#f2efe8] text-ink hover:border-ink/50'
                    }`}
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span
                        className={`mono-label text-[0.6875rem] ${
                          isSelected ? 'text-paper/80' : 'text-ink/70'
                        }`}
                      >
                        0{step.n}
                      </span>
                      <span
                        className={`mono-label rounded-full border px-2 py-0.5 text-[0.58rem] ${
                          isSelected
                            ? 'border-paper/35 text-paper'
                            : 'border-line bg-paper text-ink/75'
                        }`}
                      >
                        {validationCopy.statusLabel}
                      </span>
                    </div>
                    <p className="mt-3 text-sm font-semibold leading-snug">{step.title}</p>
                  </button>
                )
              })}
            </div>
          </div>

          <div
            id={desktopPanelId}
            role="tabpanel"
            aria-labelledby={`validation-tab-${activeStep.id}`}
            data-testid="validation-tabpanel"
            className="mt-6 rounded-2xl border border-line bg-paper p-6 sm:p-8"
          >
            <StepDetailBody
              step={activeStep}
              gateCriteria={gateCriteria}
              onJumpToLadder={handleJumpToLadder}
            />
          </div>
        </div>

        {/* A) Mobile Accordion (< 900px) */}
        <div
          className="mt-8 space-y-3 min-[900px]:hidden"
          data-testid="validation-mobile-accordion"
        >
          {validationSteps.map((step) => {
            const isSelected = step.id === activeStep.id
            const accPanelId = `validation-acc-panel-${step.id}`
            return (
              <div key={step.id} className="rounded-2xl border border-line bg-paper">
                <button
                  ref={(el) => {
                    accordionRefs.current[step.id] = el
                  }}
                  type="button"
                  data-testid={`validation-accordion-${step.id}`}
                  aria-expanded={isSelected}
                  aria-controls={accPanelId}
                  onClick={() => selectStep(step.id)}
                  className="flex min-h-14 w-full items-center justify-between gap-3 px-4 py-3 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
                >
                  <div>
                    <span className="mono-label text-[0.625rem] text-ink/70">0{step.n}</span>
                    <p className="text-base font-semibold text-ink">{step.title}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className="mono-label rounded-full border border-line bg-[#f2efe8] px-2.5 py-0.5 text-[0.6rem] text-ink">
                      {validationCopy.statusLabel}
                    </span>
                    <span aria-hidden="true" className="font-mono text-sm text-ink">
                      {isSelected ? '−' : '+'}
                    </span>
                  </div>
                </button>
                {isSelected ? (
                  <div id={accPanelId} className="border-t border-line p-4">
                    <StepDetailBody
                      step={step}
                      gateCriteria={gateCriteria}
                      onJumpToLadder={handleJumpToLadder}
                    />
                  </div>
                ) : null}
              </div>
            )
          })}
        </div>

        {/* B) Known unknowns linking to validation steps */}
        <div
          className="mt-8 rounded-2xl border border-line bg-[#f2efe8] p-6"
          data-testid="validation-unknowns"
        >
          <h3 className="mono-label text-xs text-ink/80">{validationCopy.unknownsTitle}</h3>
          <ul className="mt-4 divide-y divide-line">
            {validationUnknowns.map((item) => {
              const targetStep = validationSteps.find((s) => s.id === item.answeredBy)
              return (
                <li
                  key={item.id}
                  className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
                >
                  <span className="text-sm text-ink">{item.text}</span>
                  {targetStep ? (
                    <button
                      type="button"
                      data-testid={`unknown-link-${item.id}`}
                      onClick={() => focusAndSelectStepFromUnknown(targetStep.id)}
                      className="mono-label inline-flex min-h-9 shrink-0 items-center gap-1.5 self-start rounded-full border border-line bg-paper px-3.5 py-1 text-[0.6875rem] text-ink hover:border-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink sm:self-auto"
                    >
                      <span>
                        {validationCopy.answeredByLabel}: {targetStep.title}
                      </span>
                    </button>
                  ) : null}
                </li>
              )
            })}
          </ul>
        </div>

        {/* C) Voices — renders ONLY when consented quotes exist */}
        {consentedVoices.length > 0 ? (
          <div
            className="mt-8 rounded-2xl border border-line bg-paper p-6"
            data-testid="validation-voices"
          >
            <h3 className="mono-label text-xs text-ink/80">{validationCopy.voicesTitle}</h3>
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              {consentedVoices.map((voice, idx) => (
                <blockquote
                  key={idx}
                  className="rounded-xl border border-line bg-[#f2efe8] p-4 text-sm text-ink"
                >
                  <p className="leading-relaxed">“{voice.quote}”</p>
                  <footer className="mono-label mt-3 text-[0.6875rem] text-ink/75">
                    {voice.role} · {voice.orgType}
                  </footer>
                </blockquote>
              ))}
            </div>
          </div>
        ) : null}

        {/* D) Closing line */}
        <p className="accent-word mt-8 text-center text-[clamp(1.35rem,2.6vw,2rem)] text-ink">
          {validationCopy.closingLine}
        </p>
      </div>
    </section>
  )
}
