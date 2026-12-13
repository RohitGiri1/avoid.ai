import { useEffect, useState } from 'react'

export const TABLET_MIN_WIDTH_PX = 768
export const MOBILE_LANDSCAPE_MAX_HEIGHT_PX = 500

export const MOBILE_SCREEN_LOCK_QUERY = `(max-width: ${TABLET_MIN_WIDTH_PX - 1}px), (max-height: ${MOBILE_LANDSCAPE_MAX_HEIGHT_PX}px) and (pointer: coarse)`

/**
 * Pure check matching mobile phone viewports (portrait width < 768px or coarse-pointer phone landscape)
 * while allowing tablets (>= 768px portrait/landscape), laptops, and desktops to view the site.
 */
export function isMobilePhoneViewport(opts: {
  width: number
  height: number
  coarsePointer?: boolean
}): boolean {
  if (opts.width < TABLET_MIN_WIDTH_PX) return true
  if (opts.coarsePointer && opts.height <= MOBILE_LANDSCAPE_MAX_HEIGHT_PX) return true
  return false
}

function getMatches(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false
  }
  return window.matchMedia(MOBILE_SCREEN_LOCK_QUERY).matches
}

export function useMobileScreenLock(): boolean {
  const [isMobileLocked, setIsMobileLocked] = useState<boolean>(getMatches)

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return
    }

    const mediaQuery = window.matchMedia(MOBILE_SCREEN_LOCK_QUERY)
    const update = () => setIsMobileLocked(mediaQuery.matches)

    update()
    mediaQuery.addEventListener('change', update)
    return () => mediaQuery.removeEventListener('change', update)
  }, [])

  return isMobileLocked
}
