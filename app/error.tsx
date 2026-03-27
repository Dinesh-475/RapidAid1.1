'use client'

// ✅ PHASE 1 – Segment-level error boundary for App Router
export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  return (
    <div className="min-h-screen bg-black text-white">
      <div className="mx-auto flex min-h-screen max-w-3xl flex-col items-center justify-center gap-5 px-6 text-center">
        <div className="rounded-full border border-red-500/30 bg-red-500/10 px-4 py-1.5 text-xs uppercase tracking-[0.24em] text-red-200">
          App error
        </div>
        <div className="space-y-2">
          <h1 className="text-3xl font-semibold">Something went wrong while loading RapidAid</h1>
          <p className="text-sm leading-6 text-white/60">
            The page hit an unexpected runtime issue. You can retry this view without losing the rest of the app.
          </p>
          {error?.message ? <p className="text-xs leading-5 text-white/35">{error.message}</p> : null}
        </div>
        <button
          type="button"
          onClick={reset}
          className="rounded-2xl border border-white/15 bg-white/10 px-5 py-3 text-sm font-medium text-white transition hover:bg-white/15"
        >
          Retry page
        </button>
      </div>
    </div>
  )
}
