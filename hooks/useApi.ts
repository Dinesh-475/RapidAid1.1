'use client'

import { useState, useEffect, useCallback } from 'react'
import { ApiResponse } from '@/lib/api-client'

interface UseApiOptions {
  skip?: boolean
  refetchInterval?: number
  onError?: (error: string) => void
  onSuccess?: (data: any) => void
}

interface UseApiState<T> {
  data: T | null
  loading: boolean
  error: string | null
}

/**
 * Custom hook for API data fetching with caching and error handling
 */
export function useApi<T>(
  fetchFunction: () => Promise<ApiResponse<T>>,
  options: UseApiOptions = {}
): UseApiState<T> & { refetch: () => Promise<void> } {
  const { skip = false, refetchInterval, onError, onSuccess } = options

  const [state, setState] = useState<UseApiState<T>>({
    data: null,
    loading: !skip,
    error: null,
  })

  const refetch = useCallback(async () => {
    setState((prev) => ({ ...prev, loading: true }))
    try {
      const response = await fetchFunction()
      if (response.success && response.data) {
        setState({ data: response.data, loading: false, error: null })
        onSuccess?.(response.data)
      } else {
        const error = response.error || 'Failed to fetch data'
        setState({ data: null, loading: false, error })
        onError?.(error)
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error'
      setState({ data: null, loading: false, error: message })
      onError?.(message)
    }
  }, [fetchFunction, onError, onSuccess])

  useEffect(() => {
    if (skip) return

    // Initial fetch
    refetch()

    // Set up refetch interval if specified
    if (refetchInterval && refetchInterval > 0) {
      const interval = setInterval(refetch, refetchInterval)
      return () => clearInterval(interval)
    }
  }, [skip, refetchInterval, refetch])

  return { ...state, refetch }
}

/**
 * Hook for managing API requests with loading and error states
 */
export function useApiMutation<T>(
  mutationFunction: (...args: any[]) => Promise<ApiResponse<T>>,
  options: UseApiOptions = {}
) {
  const { onError, onSuccess } = options

  const [state, setState] = useState<UseApiState<T>>({
    data: null,
    loading: false,
    error: null,
  })

  const mutate = useCallback(
    async (...args: any[]): Promise<T | null> => {
      setState({ data: null, loading: true, error: null })
      try {
        const response = await mutationFunction(...args)
        if (response.success && response.data) {
          setState({ data: response.data, loading: false, error: null })
          onSuccess?.(response.data)
          return response.data
        } else {
          const error = response.error || 'Mutation failed'
          setState({ data: null, loading: false, error })
          onError?.(error)
          return null
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Unknown error'
        setState({ data: null, loading: false, error: message })
        onError?.(message)
        return null
      }
    },
    [mutationFunction, onError, onSuccess]
  )

  return { ...state, mutate }
}
