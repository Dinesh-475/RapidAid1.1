'use client'

import Link from 'next/link'

// ✅ PHASE 1 – Global recovery surface for uncaught App Router failures
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  return (
    <html lang="en">
      <body className="bg-black text-white">
        <div className="mx-auto flex min-h-screen max-w-3xl flex-col items-center justify-center gap-5 px-6 text-center">
          <div className="rounded-full border border-red-500/30 bg-red-500/10 px-4 py-1.5 text-xs uppercase tracking-[0.24em] text-red-200">
            Global error
          </div>
          <div className="space-y-2">
            <h1 className="text-3xl font-semibold">RapidAid hit a critical rendering error</h1>
            <p className="text-sm leading-6 text-white/60">
              Try reloading this application shell. If the problem keeps returning, go back to login and start a fresh session.
            </p>
            {error?.message ? <p className="text-xs leading-5 text-white/35">{error.message}</p> : null}
          </div>
          <div className="flex flex-col gap-3 sm:flex-row">
            <button
              type="button"
              onClick={reset}
              className="rounded-2xl border border-white/15 bg-white/10 px-5 py-3 text-sm font-medium text-white transition hover:bg-white/15"
            >
              Retry app
            </button>
            <Link
              href="/auth/login"
              className="rounded-2xl border border-white/15 bg-black px-5 py-3 text-sm font-medium text-white transition hover:bg-white/5"
            >
              Back to login
            </Link>
          </div>
        </div>
      </body>
    </html>
  )
}
