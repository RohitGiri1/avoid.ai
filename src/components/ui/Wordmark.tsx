export interface WordmarkProps {
  className?: string
}

export function Wordmark({ className = '' }: WordmarkProps) {
  return (
    <span
      className={`inline-flex items-baseline font-sans text-xl font-bold tracking-[-0.03em] leading-none ${className}`}
    >
      <span>avoid</span>
      <span
        aria-hidden="true"
        className="ml-[0.08em] inline-block h-[0.26em] w-[0.26em] rounded-full bg-risk"
      />
    </span>
  )
}
