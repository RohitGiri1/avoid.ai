import { Link } from 'react-router'

export default function NotFound() {
  return (
    <section className="mx-auto flex min-h-[70dvh] w-full max-w-6xl flex-col justify-center px-5 py-24 sm:px-8">
      <p className="mono-label text-muted">404</p>
      <h1 className="headline-lg mt-3">Page not found</h1>
      <p className="prose-measure mt-4 text-base text-muted">
        The page you’re looking for doesn’t exist.
      </p>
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
