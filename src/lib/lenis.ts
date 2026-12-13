import Lenis from 'lenis'
import { gsap, ScrollTrigger } from '@/lib/gsap'

let lenisInstance: Lenis | null = null
let tickerCallback: ((time: number) => void) | null = null

export interface LenisController {
  lenis: Lenis
  destroy: () => void
}

export function initLenis(): LenisController {
  if (lenisInstance) {
    return {
      lenis: lenisInstance,
      destroy: destroyLenis,
    }
  }

  const lenis = new Lenis({
    lerp: 0.1,
    smoothWheel: true,
  })

  lenis.on('scroll', ScrollTrigger.update)

  const onTick = (time: number) => {
    lenis.raf(time * 1000)
  }

  gsap.ticker.add(onTick)
  gsap.ticker.lagSmoothing(0)

  lenisInstance = lenis
  tickerCallback = onTick

  return {
    lenis,
    destroy: destroyLenis,
  }
}

export function destroyLenis(): void {
  if (tickerCallback) {
    gsap.ticker.remove(tickerCallback)
    tickerCallback = null
  }
  if (lenisInstance) {
    lenisInstance.destroy()
    lenisInstance = null
  }
}

export function getLenis(): Lenis | null {
  return lenisInstance
}

export function scrollToElement(element: HTMLElement, immediate = false): void {
  if (lenisInstance && !immediate) {
    lenisInstance.resize()
    const targetTop = Math.max(0, element.getBoundingClientRect().top + window.scrollY)
    lenisInstance.scrollTo(targetTop, { offset: 0 })
    return
  }

  element.scrollIntoView({
    behavior: immediate ? 'auto' : 'smooth',
    block: 'start',
  })
}
