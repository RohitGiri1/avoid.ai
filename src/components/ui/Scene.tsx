import type { ReactNode } from 'react'
import type { SceneId } from '@/data/scenes'

export interface SceneProps {
  id: SceneId
  title: string
  dark?: boolean
  active?: boolean
  headingLevel?: 1 | 2
  titleClassName?: string
  className?: string
  children?: ReactNode
}

export function Scene({
  id,
  title,
  dark = false,
  active = false,
  headingLevel = 2,
  titleClassName = '',
  className = '',
  children,
}: SceneProps) {
  const Heading = headingLevel === 1 ? 'h1' : 'h2'
  const surfaceClasses = dark ? 'bg-stage text-stage-ink' : 'bg-paper text-ink border-b border-line'

  return (
    <section
      id={id}
      data-scene-id={id}
      data-active={active ? 'true' : 'false'}
      aria-labelledby={`${id}-heading`}
      className={`min-h-screen w-full px-5 py-24 sm:px-8 md:px-12 lg:px-16 flex flex-col justify-center ${surfaceClasses} ${className}`}
    >
      <div className="mx-auto w-full max-w-6xl">
        <Heading id={`${id}-heading`} className={`headline-xl ${titleClassName}`}>
          {title}
        </Heading>
        {children}
      </div>
    </section>
  )
}
