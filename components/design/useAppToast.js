'use client'

import { toast } from '@/hooks/use-toast'

/**
 * Consistent toast API across the app.
 * Keeps copy + defaults uniform so UX feels "designed".
 */
export function useAppToast() {
  const notify = ({ type = 'default', title, description }) => {
    const prefix =
      type === 'success'
        ? 'Success'
        : type === 'danger'
          ? 'Error'
          : type === 'warning'
            ? 'Warning'
            : null

    toast({
      title: prefix ? `${prefix}: ${title}` : title,
      description,
    })
  }

  return {
    notifySuccess: (title, description) => notify({ type: 'success', title, description }),
    notifyError: (title, description) => notify({ type: 'danger', title, description }),
    notifyWarning: (title, description) => notify({ type: 'warning', title, description }),
    notify,
  }
}

