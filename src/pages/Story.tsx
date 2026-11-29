import { useEffect } from 'react'
import { useLocation } from 'react-router'
import { Hook } from '@/components/scenes/Hook'
import { Ladder } from '@/components/scenes/Ladder'
import { Problem } from '@/components/scenes/Problem'
import { Reinvent } from '@/components/scenes/Reinvent'
import { Scale } from '@/components/scenes/Scale'
import { WhyNow } from '@/components/scenes/WhyNow'
import { Scene } from '@/components/ui/Scene'
import { scenes, type SceneId } from '@/data/scenes'
import { useActiveScene } from '@/hooks/useActiveScene'
import { useReducedMotion } from '@/hooks/useReducedMotion'
import { ScrollTrigger } from '@/lib/gsap'
import { scrollToElement } from '@/lib/lenis'

const DARK_SCENES = new Set<SceneId>(['trust', 'ask'])
const BEFORE_LADDER_PLACEHOLDERS = scenes.filter((scene) => scene.id === 'product')
const AFTER_LADDER_PLACEHOLDERS = scenes.filter((scene) =>
  ['trust', 'wedge', 'business', 'landscape', 'validation', 'ask'].includes(scene.id),
)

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
      <Scale />
      <Problem />
      <WhyNow />
      <Reinvent />
      {BEFORE_LADDER_PLACEHOLDERS.map((scene) => (
        <Scene
          key={scene.id}
          id={scene.id}
          title={scene.title}
          dark={DARK_SCENES.has(scene.id)}
          active={activeScene === scene.id}
          headingLevel={2}
        />
      ))}
      <Ladder />
      {AFTER_LADDER_PLACEHOLDERS.map((scene) => (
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
