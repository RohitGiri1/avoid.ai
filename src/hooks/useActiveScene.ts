import { useEffect, useState } from 'react'
import type { SceneId } from '@/data/scenes'

export function useActiveScene(enabled = true): SceneId | null {
  const [activeScene, setActiveScene] = useState<SceneId | null>(null)

  useEffect(() => {
    if (!enabled || typeof IntersectionObserver === 'undefined') {
      return
    }

    const elements = Array.from(document.querySelectorAll<HTMLElement>('[data-scene-id]'))
    if (elements.length === 0) {
      return
    }

    const ratios = new Map<string, number>()

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const sceneId = entry.target.getAttribute('data-scene-id')
          if (!sceneId) continue
          ratios.set(sceneId, entry.isIntersecting ? entry.intersectionRatio : 0)
        }

        let bestId: SceneId | null = null
        let bestRatio = 0
        for (const [id, ratio] of ratios.entries()) {
          if (ratio > bestRatio) {
            bestRatio = ratio
            bestId = id as SceneId
          }
        }

        if (bestId) {
          setActiveScene(bestId)
        }
      },
      {
        threshold: [0.15, 0.35, 0.6, 0.85],
        rootMargin: '-10% 0px -10% 0px',
      },
    )

    for (const el of elements) {
      observer.observe(el)
    }

    return () => {
      observer.disconnect()
    }
  }, [enabled])

  return activeScene
}
