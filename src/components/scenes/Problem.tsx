import { useRef, useState } from 'react'
import { SampleStatement } from '@/components/scenes/SampleStatement'
import { SplitReveal } from '@/components/ui/SplitReveal'
import { useReducedMotion } from '@/hooks/useReducedMotion'
import { gsap, ScrollTrigger, useGSAP } from '@/lib/gsap'

const DOC_CARDS = [
  { id: 'bank', title: 'Bank statement' },
  { id: 'salary', title: 'Salary slip' },
  { id: 'bureau', title: 'Bureau summary' },
] as const

function FlatDocCard({ title, highlight = false }: { title: string; highlight?: boolean }) {
  return (
    <div
      className={`rounded-card border p-4 ${
        highlight ? 'border-stage-ink/40 bg-[#151A25]' : 'border-stage-ink/20 bg-[#11151E]'
      }`}
    >
      <span className="mono-label block text-[0.6875rem] text-stage-ink">{title}</span>
      <div aria-hidden="true" className="mt-3 space-y-2">
        <span className="block h-1.5 w-3/4 rounded-full bg-stage-ink/20" />
        <span className="block h-1.5 w-1/2 rounded-full bg-stage-ink/15" />
        <span className="block h-1.5 w-5/6 rounded-full bg-stage-ink/10" />
      </div>
    </div>
  )
}

function AnalystFigure() {
  return (
    <svg
      viewBox="0 0 80 72"
      aria-hidden="true"
      className="h-14 w-16 text-stage-ink/60 sm:h-16 sm:w-20"
      fill="currentColor"
    >
      <circle cx="40" cy="20" r="13" />
      <path d="M14 66 C14 48, 26 40, 40 40 C54 40, 66 48, 66 66 Z" />
    </svg>
  )
}

function SweepClock({ handRef }: { handRef?: React.Ref<SVGLineElement> }) {
  return (
    <svg
      viewBox="0 0 48 48"
      aria-hidden="true"
      className="h-10 w-10 text-stage-ink/60 sm:h-11 sm:w-11"
      fill="none"
    >
      <circle cx="24" cy="24" r="20" stroke="currentColor" strokeWidth="2" />
      <line
        ref={handRef}
        x1="24"
        y1="24"
        x2="24"
        y2="9"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <circle cx="24" cy="24" r="2.2" fill="currentColor" />
    </svg>
  )
}

export function Problem() {
  const sectionRef = useRef<HTMLElement>(null)
  const contentRef = useRef<HTMLDivElement>(null)
  const headlineTlRef = useRef<gsap.core.Timeline | null>(null)
  const [tableInteractive, setTableInteractive] = useState(false)
  const prefersReducedMotion = useReducedMotion()

  // Animated stage refs
  const deskStageRef = useRef<HTMLDivElement>(null)
  const deskLineRef = useRef<HTMLDivElement>(null)
  const docBankRef = useRef<HTMLDivElement>(null)
  const docSalaryRef = useRef<HTMLDivElement>(null)
  const docBureauRef = useRef<HTMLDivElement>(null)
  const analystGroupRef = useRef<HTMLDivElement>(null)
  const clockHandRef = useRef<SVGLineElement>(null)
  const pileRef = useRef<HTMLDivElement>(null)
  const readCaptionRef = useRef<HTMLParagraphElement>(null)
  const tableWrapRef = useRef<HTMLDivElement>(null)
  const missCaptionRef = useRef<HTMLParagraphElement>(null)

  useGSAP(
    () => {
      if (prefersReducedMotion || !sectionRef.current || !contentRef.current) return

      // Reveal headline on scene entry
      const entryTrigger = ScrollTrigger.create({
        trigger: sectionRef.current,
        start: 'top 75%',
        once: true,
        onEnter: () => {
          headlineTlRef.current?.play(0)
        },
      })

      // Smooth background transition: paper (#F7F5F0) -> dark stage (#0B0D12)
      gsap.set(sectionRef.current, { backgroundColor: '#F7F5F0' })
      gsap.set(contentRef.current, { opacity: 0 })

      const bgEntryTl = gsap.timeline({
        scrollTrigger: {
          trigger: sectionRef.current,
          start: 'top 92%',
          end: 'top 22%',
          scrub: true,
        },
      })

      bgEntryTl
        .to(sectionRef.current, { backgroundColor: '#0B0D12', ease: 'none', duration: 1 }, 0)
        .to(contentRef.current, { opacity: 1, ease: 'none', duration: 0.65 }, 0.35)

      // Continuous sweeping clock hand
      let clockTween: gsap.core.Tween | null = null
      if (clockHandRef.current) {
        gsap.set(clockHandRef.current, { svgOrigin: '24 24' })
        clockTween = gsap.to(clockHandRef.current, {
          rotation: 360,
          duration: 3.2,
          repeat: -1,
          ease: 'none',
          paused: true,
        })
      }

      const mm = gsap.matchMedia()

      const setupBeats = (isMobile: boolean) => {
        const bank = docBankRef.current
        const salary = docSalaryRef.current
        const bureau = docBureauRef.current
        const analyst = analystGroupRef.current
        const deskLine = deskLineRef.current
        const pile = pileRef.current
        const readCap = readCaptionRef.current
        const deskStage = deskStageRef.current
        const tableWrap = tableWrapRef.current
        const missCap = missCaptionRef.current

        if (
          !bank ||
          !salary ||
          !bureau ||
          !analyst ||
          !deskLine ||
          !pile ||
          !readCap ||
          !deskStage ||
          !tableWrap ||
          !missCap
        ) {
          return
        }

        const getHeaderOffset = () => {
          const header = document.querySelector('header')
          return header ? Math.round(header.getBoundingClientRect().height) : 0
        }

        // Initial states
        gsap.set([bank, salary, bureau], { x: 80, y: 0, opacity: 0, scale: 1, rotation: 0 })
        gsap.set(deskLine, { scaleX: 0, opacity: 0, transformOrigin: 'left center' })
        gsap.set(analyst, { opacity: 0, y: 12 })
        gsap.set(pile, { opacity: 0, scale: 0.9 })
        gsap.set(readCap, { opacity: 0, y: 8 })
        gsap.set(deskStage, { opacity: 1 })
        gsap.set(tableWrap, { opacity: 0, scale: 0.92, y: 18 })
        gsap.set(missCap, { opacity: 0, y: 8 })
        setTableInteractive(false)

        const pullX = isMobile ? 0 : 260
        const pullY = isMobile ? 96 : 0

        const tl = gsap.timeline({
          scrollTrigger: {
            trigger: sectionRef.current,
            start: () => `top ${getHeaderOffset()}px`,
            end: isMobile ? '+=165%' : '+=220%',
            pin: true,
            scrub: true,
            invalidateOnRefresh: true,
            onUpdate: (self) => {
              const ready = self.progress >= 0.92
              setTableInteractive(ready)
              if (clockTween) {
                if (self.progress >= 0.3 && self.progress <= 0.68) {
                  clockTween.play()
                } else {
                  clockTween.pause()
                }
              }
            },
          },
        })

        // Beat 1 (0 - 30%): desk line + 3 docs slide in from right and stack on left
        tl.to(deskLine, { scaleX: 1, opacity: 1, duration: 0.9, ease: 'none' }, 0)
          .to(bank, { x: 0, opacity: 1, duration: 1.0, ease: 'power2.out' }, 0.25)
          .to(salary, { x: 0, opacity: 1, duration: 1.0, ease: 'power2.out' }, 0.85)
          .to(bureau, { x: 0, opacity: 1, duration: 1.0, ease: 'power2.out' }, 1.45)

        // Beat 2 (30 - 62%): analyst + clock appear, docs pulled one by one, faint pile builds, "Read by hand."
        tl.to(analyst, { opacity: 1, y: 0, duration: 0.7, ease: 'power2.out' }, 3.0)
          .to(readCap, { opacity: 1, y: 0, duration: 0.6, ease: 'power2.out' }, 3.2)
          .to(
            bureau,
            { x: pullX, y: pullY, scale: 0.88, opacity: 0.25, duration: 0.9, ease: 'none' },
            3.5,
          )
          .to(pile, { opacity: 0.45, scale: 0.96, duration: 0.5, ease: 'none' }, 4.0)
          .to(
            salary,
            { x: pullX, y: pullY, scale: 0.88, opacity: 0.25, duration: 0.9, ease: 'none' },
            4.3,
          )
          .to(pile, { opacity: 0.7, scale: 1, duration: 0.5, ease: 'none' }, 4.8)
          .to(
            bank,
            {
              x: isMobile ? 0 : pullX * 0.5,
              y: isMobile ? pullY * 0.45 : -10,
              scale: 1.04,
              duration: 0.9,
              ease: 'none',
            },
            5.1,
          )

        // Beat 3 (62 - 100%): desk/analyst/other docs fade out; Bank statement enlarges into interactive table
        tl.to(
          [analyst, pile, readCap, deskLine, salary, bureau],
          { opacity: 0, duration: 0.8, ease: 'none' },
          6.2,
        )
          .to(bank, { opacity: 0, scale: 1.12, duration: 0.7, ease: 'none' }, 6.5)
          .to(deskStage, { opacity: 0, duration: 0.5, ease: 'none' }, 6.9)
          .to(tableWrap, { opacity: 1, scale: 1, y: 0, duration: 1.2, ease: 'power2.out' }, 7.1)
          .to(missCap, { opacity: 1, y: 0, duration: 0.7, ease: 'power2.out' }, 8.3)
          .to({}, { duration: 1.0 }, 9.0)

        return () => {
          tl.kill()
        }
      }

      mm.add('(min-width: 640px)', () => setupBeats(false))
      mm.add('(max-width: 639px)', () => setupBeats(true))

      return () => {
        mm.revert()
        clockTween?.kill()
        bgEntryTl.kill()
        entryTrigger.kill()
      }
    },
    { scope: sectionRef, dependencies: [prefersReducedMotion], revertOnUpdate: true },
  )

  if (prefersReducedMotion) {
    return (
      <section
        ref={sectionRef}
        id="problem"
        data-scene-id="problem"
        aria-labelledby="problem-heading"
        className="min-h-[100svh] w-full border-y border-line bg-stage px-5 py-24 text-stage-ink sm:px-8 md:px-12 lg:px-16"
      >
        <div className="mx-auto w-full max-w-6xl">
          <h2 id="problem-heading" className="headline-lg text-stage-ink">
            Underwriting still starts with a PDF and a human.
          </h2>

          <div className="mt-12 grid grid-cols-1 items-center gap-8 border-b border-stage-ink/15 pb-10 sm:grid-cols-[1fr_auto]">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {DOC_CARDS.map((card, index) => (
                <FlatDocCard key={card.id} title={card.title} highlight={index === 0} />
              ))}
            </div>
            <div className="flex items-center gap-4">
              <AnalystFigure />
              <SweepClock />
              <p className="mono-label text-stage-ink/80">Read by hand.</p>
            </div>
          </div>

          <div className="mt-10 flex flex-col items-center">
            <SampleStatement interactive />
            <p className="mono-label mt-4 text-stage-ink/80">One edited number. Easy to miss.</p>
          </div>
        </div>
      </section>
    )
  }

  return (
    <section
      ref={sectionRef}
      id="problem"
      data-scene-id="problem"
      aria-labelledby="problem-heading"
      className="relative flex min-h-[calc(100svh-4rem)] w-full flex-col justify-center overflow-x-clip bg-stage px-5 py-12 text-stage-ink sm:px-8 md:px-12 lg:px-16"
    >
      <div
        ref={contentRef}
        className="mx-auto flex w-full max-w-6xl flex-col justify-between gap-8"
      >
        <SplitReveal
          as="h2"
          id="problem-heading"
          trigger="manual"
          text="Underwriting still starts with a PDF and a human."
          duration={0.6}
          stagger={0.04}
          onTimeline={(tl) => {
            headlineTlRef.current = tl
          }}
          className="headline-lg text-stage-ink"
        />

        <div className="relative min-h-[430px] w-full sm:min-h-[470px]">
          {/* Beats 1 & 2 Desk Stage */}
          <div
            ref={deskStageRef}
            className="absolute inset-0 flex flex-col justify-between py-2 sm:py-6"
          >
            <div className="grid grid-cols-1 items-center gap-8 sm:grid-cols-[1.2fr_1fr]">
              {/* Left: Stacked Document Cards */}
              <div className="relative flex flex-col gap-3 sm:max-w-xs">
                <div ref={docBankRef}>
                  <FlatDocCard title="Bank statement" highlight />
                </div>
                <div ref={docSalaryRef}>
                  <FlatDocCard title="Salary slip" />
                </div>
                <div ref={docBureauRef}>
                  <FlatDocCard title="Bureau summary" />
                </div>
              </div>

              {/* Right (below on mobile): Analyst + Clock + Faint Pile */}
              <div
                ref={analystGroupRef}
                className="flex flex-col items-start gap-4 sm:items-end sm:text-right"
              >
                <div className="flex items-center gap-4">
                  <AnalystFigure />
                  <SweepClock handRef={clockHandRef} />
                </div>
                <div
                  ref={pileRef}
                  aria-hidden="true"
                  className="h-10 w-32 rounded-lg border border-stage-ink/20 bg-stage-ink/5"
                />
                <p ref={readCaptionRef} className="mono-label text-stage-ink/80">
                  Read by hand.
                </p>
              </div>
            </div>

            <div
              ref={deskLineRef}
              aria-hidden="true"
              className="mt-6 h-px w-full bg-stage-ink/25"
            />
          </div>

          {/* Beat 3 Centered SampleStatement Table */}
          <div
            ref={tableWrapRef}
            className={`relative z-10 flex flex-col items-center ${
              tableInteractive ? 'pointer-events-auto' : 'pointer-events-none'
            }`}
          >
            <SampleStatement interactive={tableInteractive} />
            <p ref={missCaptionRef} className="mono-label mt-4 text-stage-ink/80">
              One edited number. Easy to miss.
            </p>
          </div>
        </div>
      </div>
    </section>
  )
}
