import { useRef, useState } from 'react'
import { Counter } from '@/components/ui/Counter'
import { SourceNote } from '@/components/ui/SourceNote'
import { SplitReveal } from '@/components/ui/SplitReveal'
import { StatChip } from '@/components/ui/StatChip'
import { formatLakhCrore, getStat, parseStatNumber } from '@/data/stats'
import { useReducedMotion } from '@/hooks/useReducedMotion'
import { gsap, ScrollTrigger, useGSAP } from '@/lib/gsap'

function describeGrowthRatio(ratio: number): string {
  if (ratio >= 1.85 && ratio <= 2.15) {
    return 'Roughly doubled in five years.'
  }
  if (ratio > 2.15 && ratio < 2.85) {
    return 'More than doubled in five years.'
  }
  if (ratio >= 2.85) {
    return `Grew ${ratio.toFixed(1)}× in five years.`
  }
  return `Up ${Math.round((ratio - 1) * 100)}% in five years.`
}

export function Scale() {
  const sectionRef = useRef<HTMLElement>(null)
  const earlierBarRef = useRef<HTMLDivElement>(null)
  const nowBarRef = useRef<HTMLDivElement>(null)
  const growthLineRef = useRef<HTMLParagraphElement>(null)
  const headlineTlRef = useRef<gsap.core.Timeline | null>(null)
  const prefersReducedMotion = useReducedMotion()
  const [entered, setEntered] = useState(prefersReducedMotion)

  const earlierStat = getStat('nbfc-credit-2021')
  const nowStat = getStat('nbfc-credit-2026')
  const shareStat = getStat('nbfc-share-scb-credit-2025')
  const growthStat = getStat('nbfc-credit-growth-sep-2026')

  const earlierVal = parseStatNumber(earlierStat)
  const nowVal = parseStatNumber(nowStat)
  const maxVal = Math.max(earlierVal, nowVal, 1)
  const earlierPct = (earlierVal / maxVal) * 100
  const nowPct = (nowVal / maxVal) * 100
  const growthText = describeGrowthRatio(nowVal / earlierVal)

  const shareChipLabel = `≈${Math.round(parseStatNumber(shareStat))}% of scheduled bank credit (Mar 2025)`
  const growthChipLabel = `+${growthStat.value}% y/y (Sep 2026)`

  useGSAP(
    () => {
      if (!sectionRef.current) return

      if (prefersReducedMotion) {
        setEntered(true)
        if (earlierBarRef.current) gsap.set(earlierBarRef.current, { scaleX: 1 })
        if (nowBarRef.current) gsap.set(nowBarRef.current, { scaleX: 1 })
        if (growthLineRef.current) gsap.set(growthLineRef.current, { opacity: 1, y: 0 })
        return
      }

      if (earlierBarRef.current) gsap.set(earlierBarRef.current, { scaleX: 0 })
      if (nowBarRef.current) gsap.set(nowBarRef.current, { scaleX: 0 })
      if (growthLineRef.current) gsap.set(growthLineRef.current, { opacity: 0, y: 12 })

      const st = ScrollTrigger.create({
        trigger: sectionRef.current,
        start: 'top 65%',
        once: true,
        onEnter: () => {
          setEntered(true)
          headlineTlRef.current?.play(0)

          if (earlierBarRef.current) {
            gsap.to(earlierBarRef.current, {
              scaleX: 1,
              duration: 0.9,
              ease: 'power3.out',
            })
          }
          if (nowBarRef.current) {
            gsap.to(nowBarRef.current, {
              scaleX: 1,
              duration: 1.1,
              delay: 0.12,
              ease: 'power3.out',
            })
          }
          if (growthLineRef.current) {
            gsap.to(growthLineRef.current, {
              opacity: 1,
              y: 0,
              duration: 0.65,
              delay: 0.35,
              ease: 'power2.out',
            })
          }
        },
      })

      return () => {
        st.kill()
      }
    },
    { scope: sectionRef, dependencies: [prefersReducedMotion], revertOnUpdate: true },
  )

  return (
    <section
      ref={sectionRef}
      id="scale"
      data-scene-id="scale"
      aria-labelledby="scale-heading"
      className="flex min-h-[100svh] w-full flex-col justify-center bg-paper px-5 py-24 text-ink sm:px-8 md:px-12 lg:px-16"
    >
      <div className="mx-auto w-full max-w-6xl">
        <SplitReveal
          as="h2"
          id="scale-heading"
          trigger="manual"
          text="India’s lending runs on NBFCs."
          duration={0.6}
          stagger={0.05}
          onTimeline={(tl) => {
            headlineTlRef.current = tl
          }}
          className="headline-lg"
        >
          India’s lending runs on <span className="accent-word">NBFCs</span>.
        </SplitReveal>

        <div className="mt-14 grid grid-cols-1 items-center gap-10 lg:grid-cols-[1.5fr_1fr] lg:gap-16">
          {/* Shared baseline horizontal bars */}
          <div className="border-l border-line pl-4 sm:pl-6">
            {/* Five years earlier */}
            <div>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="mono-label text-muted">Five years earlier</span>
                <span className="inline-flex items-center gap-2 font-mono text-sm font-medium text-muted sm:text-base">
                  <Counter
                    target={earlierVal}
                    trigger={entered}
                    format={(val) => formatLakhCrore(Math.round(val))}
                  />
                  <SourceNote stat={earlierStat} />
                </span>
              </div>
              <div className="mt-2.5 h-8 w-full sm:h-10">
                <div
                  ref={earlierBarRef}
                  data-bar="earlier"
                  style={{ width: `${earlierPct}%`, transformOrigin: 'left center' }}
                  className="h-full rounded-r-lg bg-muted"
                />
              </div>
            </div>

            {/* Now */}
            <div className="mt-8">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="mono-label text-ink">Now</span>
                <span className="inline-flex items-center gap-2 font-mono text-base font-semibold text-ink sm:text-lg">
                  <Counter
                    target={nowVal}
                    trigger={entered}
                    format={(val) => formatLakhCrore(Math.round(val), { plus: true })}
                  />
                  <SourceNote stat={nowStat} />
                </span>
              </div>
              <div className="mt-2.5 h-10 w-full sm:h-12">
                <div
                  ref={nowBarRef}
                  data-bar="now"
                  style={{ width: `${nowPct}%`, transformOrigin: 'left center' }}
                  className="flex h-full overflow-hidden rounded-r-lg bg-ink"
                >
                  <span className="flex-1" />
                  <span aria-hidden="true" className="h-full w-2.5 shrink-0 bg-risk" />
                </div>
              </div>
            </div>
          </div>

          <p
            ref={growthLineRef}
            className="accent-word text-[clamp(1.85rem,3.6vw,3rem)] leading-[1.12] text-ink"
          >
            {growthText}
          </p>
        </div>

        <div className="mt-14 flex flex-wrap gap-3">
          <StatChip label={shareChipLabel} stat={shareStat} />
          <StatChip label={growthChipLabel} stat={growthStat} />
        </div>
      </div>
    </section>
  )
}
