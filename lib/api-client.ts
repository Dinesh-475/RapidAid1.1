/**
 * API Client for RapidAid
 * This file provides utilities for connecting to backend API endpoints
 * Replace the API_BASE_URL with your actual backend URL
 */

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api'

export interface ApiResponse<T> {
  success: boolean
  data?: T
  error?: string
  message?: string
}

export interface Incident {
  id: string
  title: string
  description: string
  location: string
  latitude: number
  longitude: number
  severity: 'low' | 'medium' | 'high' | 'critical'
  status: 'pending' | 'active' | 'resolved'
  createdAt: string
  assignedVolunteers?: string[]
}

export interface VolunteerProfile {
  id: string
  name: string
  email: string
  phone: string
  status: 'verified' | 'pending' | 'rejected'
  type: 'standard' | 'delivery'
  verificationDate?: string
  lastActive?: string
  responseCount: number
  avgResponseTime: number
}

export interface ActivityLog {
  id: string
  userId: string
  type: 'incident' | 'response' | 'verification' | 'assignment'
  title: string
  description: string
  metadata?: Record<string, any>
  timestamp: string
}

/**
 * Generic API request handler
 */
async function apiRequest<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<ApiResponse<T>> {
  try {
    const url = `${API_BASE_URL}${endpoint}`

    const response = await fetch(url, {
      headers: {
        'Content-Type': 'application/json',
        ...options.headers,
      },
      ...options,
    })

    const data = await response.json()

    if (!response.ok) {
      return {
        success: false,
        error: data.error || `API Error: ${response.status}`,
      }
    }

    return {
      success: true,
      data,
    }
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error occurred',
    }
  }
}

/**
 * Incident API endpoints
 */
export const incidentApi = {
  getAll: async (filters?: Record<string, any>): Promise<ApiResponse<Incident[]>> => {
    const params = new URLSearchParams(filters).toString()
    return apiRequest<Incident[]>(`/incidents?${params}`)
  },

  getById: async (id: string): Promise<ApiResponse<Incident>> => {
    return apiRequest<Incident>(`/incidents/${id}`)
  },

  create: async (data: Partial<Incident>): Promise<ApiResponse<Incident>> => {
    return apiRequest<Incident>('/incidents', {
      method: 'POST',
      body: JSON.stringify(data),
    })
  },

  update: async (id: string, data: Partial<Incident>): Promise<ApiResponse<Incident>> => {
    return apiRequest<Incident>(`/incidents/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    })
  },

  delete: async (id: string): Promise<ApiResponse<void>> => {
    return apiRequest<void>(`/incidents/${id}`, {
      method: 'DELETE',
    })
  },
}

/**
 * Volunteer API endpoints
 */
export const volunteerApi = {
  getAll: async (filters?: Record<string, any>): Promise<ApiResponse<VolunteerProfile[]>> => {
    const params = new URLSearchParams(filters).toString()
    return apiRequest<VolunteerProfile[]>(`/volunteers?${params}`)
  },

  getById: async (id: string): Promise<ApiResponse<VolunteerProfile>> => {
    return apiRequest<VolunteerProfile>(`/volunteers/${id}`)
  },

  getProfile: async (): Promise<ApiResponse<VolunteerProfile>> => {
    return apiRequest<VolunteerProfile>('/volunteers/profile')
  },

  update: async (id: string, data: Partial<VolunteerProfile>): Promise<ApiResponse<VolunteerProfile>> => {
    return apiRequest<VolunteerProfile>(`/volunteers/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    })
  },

  approve: async (id: string): Promise<ApiResponse<VolunteerProfile>> => {
    return apiRequest<VolunteerProfile>(`/volunteers/${id}/approve`, {
      method: 'POST',
    })
  },

  reject: async (id: string, reason?: string): Promise<ApiResponse<void>> => {
    return apiRequest<void>(`/volunteers/${id}/reject`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    })
  },
}

/**
 * Activity API endpoints
 */
export const activityApi = {
  getRecent: async (limit = 10): Promise<ApiResponse<ActivityLog[]>> => {
    return apiRequest<ActivityLog[]>(`/activity?limit=${limit}`)
  },

  getUserActivity: async (userId: string, limit = 10): Promise<ApiResponse<ActivityLog[]>> => {
    return apiRequest<ActivityLog[]>(`/activity/user/${userId}?limit=${limit}`)
  },

  log: async (data: Omit<ActivityLog, 'id' | 'timestamp'>): Promise<ApiResponse<ActivityLog>> => {
    return apiRequest<ActivityLog>('/activity', {
      method: 'POST',
      body: JSON.stringify(data),
    })
  },
}

/**
 * Statistics API endpoints
 */
export const statsApi = {
  getDashboard: async (): Promise<
    ApiResponse<{
      totalIncidents: number
      activeIncidents: number
      verifiedVolunteers: number
      pendingVerifications: number
      avgResponseTime: number
    }>
  > => {
    return apiRequest('/stats/dashboard')
  },

  getVolunteerStats: async (userId: string): Promise<
    ApiResponse<{
      totalResponses: number
      thisMonth: number
      avgResponseTime: number
      activeTeam: number
    }>
  > => {
    return apiRequest(`/stats/volunteer/${userId}`)
  },
}

/**
 * Upload API for files (ID, License documents)
 */
export const uploadApi = {
  uploadDocument: async (
    file: File,
    type: 'id' | 'license',
    userId: string
  ): Promise<ApiResponse<{ url: string; documentId: string }>> => {
    const formData = new FormData()
    formData.append('file', file)
    formData.append('type', type)
    formData.append('userId', userId)

    try {
      const response = await fetch(`${API_BASE_URL}/upload`, {
        method: 'POST',
        body: formData,
      })

      const data = await response.json()

      if (!response.ok) {
        return {
          success: false,
          error: data.error || 'Upload failed',
        }
      }

      return {
        success: true,
        data,
      }
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Upload error',
      }
    }
  },
}
