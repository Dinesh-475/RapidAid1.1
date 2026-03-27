'use client'

// ✅ PHASE 1 – Global App Router loading shell
export default function RootLoading() {
  return (
    <div className="min-h-screen bg-black text-white">
      <div className="mx-auto flex min-h-screen max-w-4xl flex-col items-center justify-center gap-4 px-6 text-center">
        <div className="h-12 w-12 animate-spin rounded-full border-2 border-white/20 border-t-white" />
        <div className="space-y-2">
          <p className="text-sm uppercase tracking-[0.24em] text-white/45">RapidAid</p>
          <h1 className="text-2xl font-semibold">Loading dashboard and emergency state</h1>
          <p className="max-w-xl text-sm leading-6 text-white/60">
            We&apos;re preparing live responders, routing, and account context for this session.
          </p>
        </div>
      </div>
    </div>
  )
}
