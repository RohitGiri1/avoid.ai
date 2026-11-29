import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router'
import { Scene } from '@/components/ui/Scene'
import { scenes, type SceneId } from '@/data/scenes'
import { useActiveScene } from '@/hooks/useActiveScene'
import { useReducedMotion } from '@/hooks/useReducedMotion'
import { gsap, ScrollTrigger, useGSAP } from '@/lib/gsap'
import { scrollToElement } from '@/lib/lenis'

const DARK_SCENES = new Set<SceneId>(['hook', 'reinvent', 'trust', 'ask'])

export default function Story() {
  const containerRef = useRef<HTMLDivElement>(null)
  const prefersReducedMotion = useReducedMotion()
  const activeScene = useActiveScene(true)
  const { hash } = useLocation()

  useGSAP(
    () => {
      if (prefersReducedMotion) {
        gsap.set('#hook-heading', { opacity: 1, y: 0, clearProps: 'transform' })
        return
      }

      gsap.fromTo(
        '#hook-heading',
        { opacity: 0, y: 24 },
        {
          opacity: 1,
          y: 0,
          duration: 0.7,
          ease: 'power3.out',
          clearProps: 'transform',
        },
      )

      // Keep ScrollTrigger wired to the story document so Lenis scroll sync can be verified.
      ScrollTrigger.create({
        trigger: '#ask',
        start: 'top bottom',
        end: 'bottom bottom',
      })
    },
    { scope: containerRef, dependencies: [prefersReducedMotion], revertOnUpdate: true },
  )

  useEffect(() => {
    if (hash !== '#ask') return
    const target = document.getElementById('ask')
    if (!target) return
    scrollToElement(target, prefersReducedMotion)
  }, [hash, prefersReducedMotion])

  return (
    <div ref={containerRef} data-active-scene={activeScene ?? ''}>
      {scenes.map((scene, index) => (
        <Scene
          key={scene.id}
          id={scene.id}
          title={scene.title}
          dark={DARK_SCENES.has(scene.id)}
          active={activeScene === scene.id}
          headingLevel={index === 0 ? 1 : 2}
        />
      ))}
    </div>
  )
}
