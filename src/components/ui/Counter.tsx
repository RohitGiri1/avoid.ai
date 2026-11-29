import { useRef, useState } from 'react'
import { useReducedMotion } from '@/hooks/useReducedMotion'
import { gsap, useGSAP } from '@/lib/gsap'

export interface CounterProps {
  target: number
  trigger?: boolean
  duration?: number
  decimals?: number
  prefix?: string
  suffix?: string
  format?: (value: number) => string
  className?: string
}

export function Counter({
  target,
  trigger = true,
  duration = 1.15,
  decimals = 0,
  prefix = '',
  suffix = '',
  format,
  className = '',
}: CounterProps) {
  const prefersReducedMotion = useReducedMotion()
  const [displayValue, setDisplayValue] = useState<number>(() =>
    prefersReducedMotion ? target : 0,
  )
  const hasPlayedRef = useRef(false)

  useGSAP(
    () => {
      if (prefersReducedMotion) {
        setDisplayValue(target)
        return
      }

      if (!trigger) {
        if (!hasPlayedRef.current) {
          setDisplayValue(0)
        }
        return
      }

      if (hasPlayedRef.current) {
        setDisplayValue(target)
        return
      }

      hasPlayedRef.current = true
      const proxy = { val: 0 }

      const tween = gsap.to(proxy, {
        val: target,
        duration,
        ease: 'power2.out',
        onUpdate: () => {
          setDisplayValue(proxy.val)
        },
        onComplete: () => {
          setDisplayValue(target)
        },
      })

      return () => {
        tween.kill()
      }
    },
    { dependencies: [target, trigger, duration, prefersReducedMotion] },
  )

  const rendered = prefersReducedMotion ? target : displayValue
  const formatted = format
    ? format(rendered)
    : `${prefix}${decimals > 0 ? rendered.toFixed(decimals) : Math.round(rendered)}${suffix}`

  return <span className={className}>{formatted}</span>
}
