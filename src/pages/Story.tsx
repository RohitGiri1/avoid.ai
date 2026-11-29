import { useEffect } from 'react'
import { useLocation } from 'react-router'
import { Hook } from '@/components/scenes/Hook'
import { Scene } from '@/components/ui/Scene'
import { scenes, type SceneId } from '@/data/scenes'
import { useActiveScene } from '@/hooks/useActiveScene'
import { useReducedMotion } from '@/hooks/useReducedMotion'
import { ScrollTrigger } from '@/lib/gsap'
import { scrollToElement } from '@/lib/lenis'

const DARK_SCENES = new Set<SceneId>(['reinvent', 'trust', 'ask'])
const PLACEHOLDER_SCENES = scenes.filter((scene) => scene.id !== 'hook')

export default function Story() {
  const prefersReducedMotion = useReducedMotion()
  const activeScene = useActiveScene(true)
  const { hash } = useLocation()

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
    const target = document.getElementById('ask')
    if (!target) return
    scrollToElement(target, prefersReducedMotion)
  }, [hash, prefersReducedMotion])

  return (
    <div data-active-scene={activeScene ?? ''}>
      <Hook />
      {PLACEHOLDER_SCENES.map((scene) => (
        <Scene
          key={scene.id}
          id={scene.id}
          title={scene.title}
          dark={DARK_SCENES.has(scene.id)}
          active={activeScene === scene.id}
          headingLevel={2}
        />
      ))}
    </div>
  )
}
