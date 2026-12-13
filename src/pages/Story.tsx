import { useCallback, useEffect, useState } from 'react'
import { useLocation } from 'react-router'
import { Ask } from '@/components/scenes/Ask'
import { Business } from '@/components/scenes/Business'
import { Hook } from '@/components/scenes/Hook'
import { Ladder } from '@/components/scenes/Ladder'
import { Landscape } from '@/components/scenes/Landscape'
import { Problem } from '@/components/scenes/Problem'
import { ProductTeaser } from '@/components/scenes/ProductTeaser'
import { Reinvent } from '@/components/scenes/Reinvent'
import { Scale } from '@/components/scenes/Scale'
import { Trust } from '@/components/scenes/Trust'
import { Validation } from '@/components/scenes/Validation'
import { Wedge } from '@/components/scenes/Wedge'
import { WhyNow } from '@/components/scenes/WhyNow'
import type { ValidationStepId } from '@/data/validation'
import { useActiveScene } from '@/hooks/useActiveScene'
import { useReducedMotion } from '@/hooks/useReducedMotion'
import { ScrollTrigger } from '@/lib/gsap'
import { scrollToElement } from '@/lib/lenis'

export default function Story() {
  const prefersReducedMotion = useReducedMotion()
  const activeScene = useActiveScene(true)
  const { hash } = useLocation()
  const [selectedValidationStep, setSelectedValidationStep] =
    useState<ValidationStepId>('discovery')
  const [validationFocusReq, setValidationFocusReq] = useState<{
    stepId: ValidationStepId
    nonce: number
  } | null>(null)

  const handleLandscapeSelectStep = useCallback((stepId: ValidationStepId) => {
    setSelectedValidationStep(stepId)
    setValidationFocusReq((prev) => ({
      stepId,
      nonce: (prev?.nonce ?? 0) + 1,
    }))
  }, [])

  useEffect(() => {
    let active = true
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      document.fonts.ready.then(() => {
        if (active) {
          ScrollTrigger.refresh()
        }
      })
    }
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (hash !== '#ask') return
    let cancelled = false
    let raf2Id = 0
    const scrollToAsk = () => {
      if (cancelled) return
      ScrollTrigger.refresh()
      const target = document.getElementById('ask')
      if (!target) return
      scrollToElement(target, prefersReducedMotion)
    }
    // Wait for child ScrollTrigger pin spacers to mount and refresh before scrolling to #ask
    const raf1Id = window.requestAnimationFrame(() => {
      raf2Id = window.requestAnimationFrame(scrollToAsk)
    })
    return () => {
      cancelled = true
      window.cancelAnimationFrame(raf1Id)
      window.cancelAnimationFrame(raf2Id)
    }
  }, [hash, prefersReducedMotion])

  return (
    <div data-active-scene={activeScene ?? ''}>
      <Hook />
      <Scale />
      <Problem />
      <WhyNow />
      <Reinvent />
      <ProductTeaser />
      <Ladder />
      <Trust />
      <Wedge />
      <Business />
      <Landscape onSelectValidationStep={handleLandscapeSelectStep} />
      <Validation
        selectedStepId={selectedValidationStep}
        onSelectStep={setSelectedValidationStep}
        focusRequest={validationFocusReq}
      />
      <Ask onSelectValidationStep={handleLandscapeSelectStep} />
    </div>
  )
}
