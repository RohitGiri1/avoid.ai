import { Link } from 'react-router'

export default function DemoUnderwriting() {
  return (
    <section className="mx-auto flex min-h-[70dvh] w-full max-w-6xl flex-col justify-center px-5 py-24 sm:px-8">
      <h1 className="headline-lg">Underwriting Demo</h1>
      <div className="mt-8">
        <Link
          to="/"
          className="inline-flex min-h-10 items-center text-sm font-medium text-ink underline underline-offset-4"
        >
          Back to story
        </Link>
      </div>
    </section>
  )
}
