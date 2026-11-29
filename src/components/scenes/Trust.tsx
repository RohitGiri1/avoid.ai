import { useId, useRef } from 'react'
import { SplitReveal } from '@/components/ui/SplitReveal'
import { StatChip } from '@/components/ui/StatChip'
import { getClaim } from '@/data/claims'
import { trustCopy, trustLayers, trustPrinciples, type TrustLayerItem } from '@/data/trust'
import { useReducedMotion } from '@/hooks/useReducedMotion'
import { gsap, ScrollTrigger, useGSAP } from '@/lib/gsap'

function LayerGlyph({ id }: { id: TrustLayerItem['id'] }) {
  return (
    <svg
      viewBox="0 0 28 28"
      aria-hidden="true"
      className="h-6 w-6 text-ink/80"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {id === 'code' ? (
        <>
          <rect x="4" y="4" width="20" height="20" rx="4" />
          <path d="M9 10h10M9 14h4M16 14h3M9 18h4M16 18h3" />
        </>
      ) : null}
      {id === 'ai' ? (
        <>
          <path d="M6 5h12l4 4v14H6V5z" />
          <path d="M18 5v4h4M10 13h8M10 17h6" />
        </>
      ) : null}
      {id === 'human' ? (
        <>
          <circle cx="14" cy="9" r="3.5" />
          <path d="M6.5 22a7.5 7.5 0 0 1 15 0" />
          <path d="M18.5 11.5l2 2 3.5-3.5" />
        </>
      ) : null}
    </svg>
  )
}

function LayerBadge({ layer }: { layer: TrustLayerItem }) {
  const tone =
    layer.id === 'code'
      ? 'border-verified/45 bg-verified/10 text-ink'
      : layer.id === 'ai'
        ? 'border-caution/60 bg-caution/15 text-ink'
        : 'border-line bg-paper text-ink'
  const dot = layer.id === 'code' ? 'bg-verified' : layer.id === 'ai' ? 'bg-caution' : 'bg-ink'

  return (
    <span
      className={`mono-label inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[0.625rem] ${tone}`}
    >
      <span aria-hidden="true" className={`inline-block h-1.5 w-1.5 rounded-full ${dot}`} />
      {layer.badge}
    </span>
  )
}

export function Trust() {
  const sectionRef = useRef<HTMLElement | null>(null)
  const headlineTlRef = useRef<gsap.core.Timeline | null>(null)
  const layerRefs = useRef<(HTMLDivElement | null)[]>([])
  const prefersReducedMotion = useReducedMotion()
  const headingId = useId()

  useGSAP(
    () => {
      const section = sectionRef.current
      if (!section) return

      const cards = layerRefs.current.filter(Boolean) as HTMLDivElement[]
      if (prefersReducedMotion) {
        gsap.set(cards, { opacity: 1, y: 0 })
        return
      }

      gsap.set(cards, { opacity: 0.2, y: 26 })

      const assembleTl = gsap.timeline({
        scrollTrigger: {
          trigger: section,
          start: 'top 85%',
          end: 'top 35%',
          scrub: true,
        },
      })

      cards.forEach((card, index) => {
        assembleTl.to(
          card,
          {
            opacity: 1,
            y: 0,
            duration: 0.55,
            ease: 'power2.out',
          },
          index * 0.16,
        )
      })

      const entryTrigger = ScrollTrigger.create({
        trigger: section,
        start: 'top 65%',
        once: true,
        onEnter: () => {
          headlineTlRef.current?.play(0)
        },
      })

      return () => {
        assembleTl.kill()
        entryTrigger.kill()
      }
    },
    { scope: sectionRef, dependencies: [prefersReducedMotion], revertOnUpdate: true },
  )

  return (
    <section
      ref={sectionRef}
      id="trust"
      data-scene-id="trust"
      aria-labelledby={headingId}
      className="flex min-h-screen w-full flex-col justify-center border-b border-line bg-paper px-5 py-20 text-ink sm:px-8 md:px-12 md:py-24 lg:px-16"
    >
      <div className="mx-auto w-full max-w-6xl">
        <p className="mono-label text-ink/70">{trustCopy.cornerLabel}</p>

        <div className="mt-4 max-w-4xl">
          <SplitReveal
            as="h2"
            id={headingId}
            trigger={prefersReducedMotion ? 'mount' : 'manual'}
            text="Code calculates. AI explains. Humans decide."
            duration={0.6}
            stagger={0.045}
            onTimeline={(tl) => {
              headlineTlRef.current = tl
            }}
            className="headline-lg text-ink"
          >
            {trustCopy.headlineParts.map((part, idx) =>
              part.italic ? (
                <span key={idx} className="font-serif italic text-ink">
                  {part.text}
                </span>
              ) : (
                <span key={idx}>{part.text}</span>
              ),
            )}
          </SplitReveal>
        </div>

        {/* Three scrubbed assembling layers */}
        <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-3" data-testid="trust-layers">
          {trustLayers.map((layer, index) => (
            <div
              key={layer.id}
              ref={(el) => {
                layerRefs.current[index] = el
              }}
              data-testid={`trust-layer-${layer.id}`}
              className="flex flex-col justify-between rounded-2xl border border-line bg-[#f2efe8] p-6"
            >
              <div>
                <div className="flex items-center justify-between gap-3">
                  <span className="mono-label text-[0.6875rem] text-ink/70">
                    Layer 0{index + 1}
                  </span>
                  <LayerGlyph id={layer.id} />
                </div>

                <h3 className="mt-4 font-sans text-xl font-semibold tracking-tight text-ink">
                  {layer.title}
                </h3>
                <p className="mt-2.5 text-sm leading-relaxed text-ink/85">{layer.sentence}</p>
              </div>

              <div className="mt-6 border-t border-line pt-4">
                <LayerBadge layer={layer} />
              </div>
            </div>
          ))}
        </div>

        {/* Four principle cards */}
        <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2" data-testid="trust-principles">
          {trustPrinciples.map((card) => (
            <div
              key={card.id}
              data-testid={`trust-principle-${card.id}`}
              className="flex flex-col justify-between rounded-2xl border border-line bg-paper p-6"
            >
              <div>
                <h3 className="font-sans text-lg font-semibold tracking-tight text-ink">
                  {card.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-ink/80">{card.line}</p>
              </div>

              {(card.badge || card.claimChips?.length || card.disclaimer) && (
                <div className="mt-4 flex flex-col gap-2.5 border-t border-line pt-4">
                  {card.badge ? (
                    <div>
                      <span className="mono-label inline-flex items-center rounded-full border border-line bg-[#f2efe8] px-3 py-1 text-[0.6875rem] text-ink">
                        {card.badge}
                      </span>
                    </div>
                  ) : null}

                  {card.claimChips && card.claimChips.length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                      {card.claimChips.map((chip) => (
                        <StatChip
                          key={chip.claimId}
                          label={chip.label}
                          claim={getClaim(chip.claimId)}
                        />
                      ))}
                    </div>
                  ) : null}

                  {card.disclaimer ? (
                    <p className="mono-label text-[0.6875rem] text-ink/75">{card.disclaimer}</p>
                  ) : null}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
