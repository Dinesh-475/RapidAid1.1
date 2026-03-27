'use client'

import { useEffect, useState } from 'react'
import { getAccessToken } from '@/lib/auth'

type ActivityItem = {
  _id: string
  actor_type: 'User' | 'Volunteer' | 'Admin'
  action: string
  target_id?: string
  lat?: number
  lng?: number
  timestamp: string
}

export function ActivityLogTable() {
  const [items, setItems] = useState<ActivityItem[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const controller = new AbortController()

    ;(async () => {
      try {
        setIsLoading(true)
        setError(null)

        const token = getAccessToken()
        const res = await fetch('/api/activities?limit=50', {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
          signal: controller.signal,
        })

        const data = await res.json()
        if (!res.ok) throw new Error(data?.error?.message || 'Failed to fetch activities')
        setItems(data.items || [])
      } catch (e) {
        if (controller.signal.aborted) return
        setError(e instanceof Error ? e.message : 'Failed to fetch activities')
      } finally {
        if (!controller.signal.aborted) setIsLoading(false)
      }
    })()

    return () => controller.abort()
  }, [])

  if (isLoading) {
    return <p className="text-sm text-white/60">Loading activity logs...</p>
  }

  if (error) {
    return <p className="text-sm text-red-400">{error}</p>
  }

  if (items.length === 0) {
    return <p className="text-sm text-white/60">No activity logs found.</p>
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-white/10 text-white/70">
            <th className="text-left py-2 pr-4">Time</th>
            <th className="text-left py-2 pr-4">Actor</th>
            <th className="text-left py-2 pr-4">Action</th>
            <th className="text-left py-2 pr-4">Target</th>
            <th className="text-left py-2">Location</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <tr key={item._id} className="border-b border-white/5 hover:bg-white/5 transition-colors">
              <td className="py-3 pr-4 text-white/70">{new Date(item.timestamp).toLocaleString()}</td>
              <td className="py-3 pr-4">{item.actor_type}</td>
              <td className="py-3 pr-4">{item.action}</td>
              <td className="py-3 pr-4 text-white/70">{item.target_id ? String(item.target_id) : '-'}</td>
              <td className="py-3 text-white/70">
                {typeof item.lat === 'number' && typeof item.lng === 'number'
                  ? `${item.lat.toFixed(4)}, ${item.lng.toFixed(4)}`
                  : '-'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
