import { useGSAP } from '@gsap/react'
import gsap from 'gsap'
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { SplitText } from 'gsap/SplitText'

let registered = false

export function ensureGsapRegistered(): void {
  if (registered) return
  gsap.registerPlugin(ScrollTrigger, SplitText, DrawSVGPlugin, useGSAP)
  registered = true
}

ensureGsapRegistered()

export { DrawSVGPlugin, gsap, ScrollTrigger, SplitText, useGSAP }
