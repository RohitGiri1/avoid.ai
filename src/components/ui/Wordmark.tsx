import type { Ref } from 'react'

export interface WordmarkProps {
  size?: 'nav' | 'hero'
  className?: string
  dotClassName?: string
  dotRef?: Ref<HTMLSpanElement>
}

export function Wordmark({
  size = 'nav',
  className = '',
  dotClassName = '',
  dotRef,
}: WordmarkProps) {
  const sizeClass = size === 'nav' ? 'text-xl' : ''

  return (
    <span
      className={`inline-flex items-baseline font-sans font-bold tracking-[-0.03em] leading-none ${sizeClass} ${className}`}
    >
      <span>avoid</span>
      <span
        ref={dotRef}
        aria-hidden="true"
        className={`ml-[0.08em] inline-block h-[0.22em] w-[0.22em] rounded-full bg-risk ${dotClassName}`}
      />
    </span>
  )
}
