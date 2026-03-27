type EmitRealtimeEventInput = {
  event: string
  payload: Record<string, unknown>
  userIds?: string[]
  roles?: string[]
  sosId?: string | null
}

export async function emitRealtimeEvent({ event, payload, userIds = [], roles = [], sosId = null }: EmitRealtimeEventInput) {
  const baseUrl = process.env.REALTIME_SERVER_URL
  if (!baseUrl) return

  try {
    await fetch(`${baseUrl.replace(/\/$/, '')}/emit`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(process.env.REALTIME_SERVER_SECRET
          ? { Authorization: `Bearer ${process.env.REALTIME_SERVER_SECRET}` }
          : {}),
      },
      body: JSON.stringify({ event, payload, userIds, roles, sosId }),
    })
  } catch {
    // Keep product flows working even when the optional realtime service is unavailable.
  }
}
