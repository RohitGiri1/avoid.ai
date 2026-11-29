import { useRef, useState } from 'react'
import { FlipCard } from '@/components/ui/FlipCard'
import { SplitReveal } from '@/components/ui/SplitReveal'
import { StatChip } from '@/components/ui/StatChip'
import { getClaim } from '@/data/claims'
import { useReducedMotion } from '@/hooks/useReducedMotion'
import { gsap, ScrollTrigger, useGSAP } from '@/lib/gsap'

export function WhyNow() {
  const sectionRef = useRef<HTMLElement>(null)
  const contentRef = useRef<HTMLDivElement>(null)
  const headlineTlRef = useRef<gsap.core.Timeline | null>(null)
  const closingRef = useRef<HTMLParagraphElement>(null)
  const prefersReducedMotion = useReducedMotion()
  const [previewCard, setPreviewCard] = useState<[boolean, boolean, boolean]>([false, false, false])

  const fraudClaim = getClaim('fraud-directions-2026')
  const freeAiClaim = getClaim('free-ai')
  const synthPressClaim = getClaim('synthetic-statements-press')
  const synthVendorClaim = getClaim('synthetic-statements-vendor')

  useGSAP(
    () => {
      if (prefersReducedMotion || !sectionRef.current || !contentRef.current) return

      // Smooth background transition: dark stage (#0B0D12) -> light paper (#F7F5F0)
      gsap.set(sectionRef.current, { backgroundColor: '#0B0D12' })
      gsap.set(contentRef.current, { opacity: 0 })
      if (closingRef.current) gsap.set(closingRef.current, { opacity: 0, y: 12 })

      const bgTl = gsap.timeline({
        scrollTrigger: {
          trigger: sectionRef.current,
          start: 'top 92%',
          end: 'top 24%',
          scrub: true,
        },
      })

      bgTl
        .to(sectionRef.current, { backgroundColor: '#F7F5F0', ease: 'none', duration: 1 }, 0)
        .to(contentRef.current, { opacity: 1, ease: 'none', duration: 0.65 }, 0.35)

      let timers: number[] = []

      const entryTrigger = ScrollTrigger.create({
        trigger: sectionRef.current,
        start: 'top 65%',
        once: true,
        onEnter: () => {
          headlineTlRef.current?.play(0)

          if (closingRef.current) {
            gsap.to(closingRef.current, {
              opacity: 1,
              y: 0,
              duration: 0.65,
              delay: 0.3,
              ease: 'power2.out',
            })
          }

          // Staggered one-time preview flip on entry, then return to front
          const staggerMs = [180, 360, 540]
          const closeMs = [1450, 1630, 1810]

          staggerMs.forEach((delayMs, idx) => {
            const tOpen = window.setTimeout(() => {
              setPreviewCard((prev) => {
                const next: [boolean, boolean, boolean] = [...prev]
                next[idx] = true
                return next
              })
            }, delayMs)
            const tClose = window.setTimeout(() => {
              setPreviewCard((prev) => {
                const next: [boolean, boolean, boolean] = [...prev]
                next[idx] = false
                return next
              })
            }, closeMs[idx])
            timers.push(tOpen, tClose)
          })
        },
      })

      return () => {
        timers.forEach((id) => window.clearTimeout(id))
        timers = []
        bgTl.kill()
        entryTrigger.kill()
      }
    },
    { scope: sectionRef, dependencies: [prefersReducedMotion], revertOnUpdate: true },
  )

  return (
    <section
      ref={sectionRef}
      id="why-now"
      data-scene-id="why-now"
      aria-labelledby="why-now-heading"
      className="flex min-h-[100svh] w-full flex-col justify-center border-b border-line bg-paper px-5 py-24 text-ink sm:px-8 md:px-12 lg:px-16"
    >
      <div ref={contentRef} className="mx-auto w-full max-w-6xl">
        <SplitReveal
          as="h2"
          id="why-now-heading"
          trigger={prefersReducedMotion ? 'mount' : 'manual'}
          text="Three things changed."
          duration={0.6}
          stagger={0.05}
          onTimeline={(tl) => {
            headlineTlRef.current = tl
          }}
          className="headline-lg"
        />

        <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-3">
          <FlipCard
            frontTitle="AI can read."
            backText="Models can now read messy documents. Code verifies every number they extract."
            badge="Our approach"
            previewFlipped={previewCard[0]}
          />

          <FlipCard
            frontTitle="Rules want proof."
            backText="RBI’s July 2026 fraud directions require early-warning frameworks at larger NBFCs, and its FREE-AI report puts explainability first."
            previewFlipped={previewCard[1]}
            backFooter={
              <>
                <StatChip label="RBI Fraud Directions (Jul 2026)" claim={fraudClaim} />
                <StatChip label="RBI FREE-AI Report" claim={freeAiClaim} />
              </>
            }
          />

          <FlipCard
            frontTitle="Fakes look real."
            backText="Synthetic statements can now pass format and balance checks. Coherence across sources is harder to fake."
            previewFlipped={previewCard[2]}
            backFooter={
              <>
                <StatChip label="AI deepfakes & statements" claim={synthPressClaim} />
                <StatChip label="Synthetic statements" claim={synthVendorClaim} />
              </>
            }
          />
        </div>

        <p
          ref={closingRef}
          className="accent-word mt-12 text-[clamp(1.5rem,3vw,2.5rem)] leading-tight text-ink"
        >
          So verification has to be smarter than the document.
        </p>
      </div>
    </section>
  )
}
