'use client'

export type BrowserNotificationPermission = NotificationPermission | 'unsupported'

export function getBrowserNotificationPermission(): BrowserNotificationPermission {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported'
  }

  return window.Notification.permission
}

export async function requestBrowserNotificationPermission(): Promise<BrowserNotificationPermission> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported'
  }

  if (window.Notification.permission === 'granted') {
    return 'granted'
  }

  try {
    return await window.Notification.requestPermission()
  } catch {
    return 'denied'
  }
}

export function showBrowserNotification({
  title,
  body,
  tag,
  url,
}: {
  title: string
  body: string
  tag: string
  url?: string
}) {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return false
  }

  if (window.Notification.permission !== 'granted') {
    return false
  }

  const notification = new window.Notification(title, {
    body,
    tag,
    requireInteraction: true,
    icon: '/icon-dark-32x32.png',
    badge: '/icon-dark-32x32.png',
  })

  notification.onclick = () => {
    if (url) {
      window.focus()
      window.location.href = url
    }
    notification.close()
  }

  return true
}
