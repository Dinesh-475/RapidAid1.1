# RapidAid API Integration Guide

This document provides instructions for integrating your RapidAid backend with the frontend application.

## Overview

The frontend is ready to connect to your backend API. All API endpoints are defined in `/lib/api-client.ts` and data fetching hooks are available in `/hooks/useApi.ts`.

## Setup

### 1. Environment Variables

Add your API URL to `.env.local`:

```env
NEXT_PUBLIC_API_URL=http://localhost:3001/api
# or for production:
NEXT_PUBLIC_API_URL=https://api.rapidaid.com/api
```

### 2. API Endpoints Expected

Your backend should implement the following endpoints:

#### Incidents
- `GET /api/incidents` - List all incidents (with optional filters)
- `GET /api/incidents/:id` - Get incident by ID
- `POST /api/incidents` - Create new incident
- `PUT /api/incidents/:id` - Update incident
- `DELETE /api/incidents/:id` - Delete incident

#### Volunteers
- `GET /api/volunteers` - List all volunteers (with optional filters)
- `GET /api/volunteers/:id` - Get volunteer by ID
- `GET /api/volunteers/profile` - Get current user's profile
- `PUT /api/volunteers/:id` - Update volunteer profile
- `POST /api/volunteers/:id/approve` - Approve volunteer verification
- `POST /api/volunteers/:id/reject` - Reject volunteer verification

#### Activity
- `GET /api/activity?limit=10` - Get recent activity logs
- `GET /api/activity/user/:userId?limit=10` - Get user activity
- `POST /api/activity` - Log new activity

#### Statistics
- `GET /api/stats/dashboard` - Get admin dashboard stats
- `GET /api/stats/volunteer/:userId` - Get user volunteer stats

#### Upload
- `POST /api/upload` - Upload documents (ID, License)

## Usage Examples

### Fetching Incidents

```tsx
'use client'

import { useApi } from '@/hooks/useApi'
import { incidentApi } from '@/lib/api-client'

export function IncidentsList() {
  const { data: incidents, loading, error } = useApi(
    () => incidentApi.getAll({ status: 'active' }),
    { refetchInterval: 5000 } // Refetch every 5 seconds
  )

  if (loading) return <div>Loading...</div>
  if (error) return <div>Error: {error}</div>

  return (
    <div>
      {incidents?.map((incident) => (
        <div key={incident.id}>{incident.title}</div>
      ))}
    </div>
  )
}
```

### Creating an Incident

```tsx
'use client'

import { useApiMutation } from '@/hooks/useApi'
import { incidentApi } from '@/lib/api-client'

export function CreateIncident() {
  const { mutate, loading } = useApiMutation(
    (data) => incidentApi.create(data),
    {
      onSuccess: () => console.log('Incident created!'),
      onError: (error) => console.log('Error:', error),
    }
  )

  const handleCreate = async () => {
    await mutate({
      title: 'Medical Emergency',
      description: 'Heart attack',
      location: '123 Main St',
      latitude: 40.7128,
      longitude: -74.006,
      severity: 'critical',
    })
  }

  return <button onClick={handleCreate}>{loading ? 'Creating...' : 'Create'}</button>
}
```

### Fetching Volunteer Stats

```tsx
'use client'

import { useApi } from '@/hooks/useApi'
import { statsApi } from '@/lib/api-client'

export function VolunteerStats() {
  const { data: stats, loading } = useApi(
    () => statsApi.getDashboard(),
    { refetchInterval: 30000 } // Refetch every 30 seconds
  )

  if (loading) return <div>Loading...</div>

  return (
    <div>
      <p>Active Incidents: {stats?.activeIncidents}</p>
      <p>Verified Volunteers: {stats?.verifiedVolunteers}</p>
    </div>
  )
}
```

## Response Format

All API endpoints should return responses in this format:

### Success Response
```json
{
  "success": true,
  "data": { /* your data */ }
}
```

### Error Response
```json
{
  "success": false,
  "error": "Error message here"
}
```

## Data Models

### Incident
```typescript
{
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
```

### VolunteerProfile
```typescript
{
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
```

### ActivityLog
```typescript
{
  id: string
  userId: string
  type: 'incident' | 'response' | 'verification' | 'assignment'
  title: string
  description: string
  metadata?: Record<string, any>
  timestamp: string
}
```

## Updating Dashboard Components

The dashboards are ready to display real data. To integrate:

1. **User Dashboard** (`/app/user/dashboard/page.tsx`):
   - Replace empty `recentActivity` state with API data using `useApi`
   - Pass fetched data to `ActivityTimeline` component

2. **Admin Dashboard** (`/app/admin/dashboard/page.tsx`):
   - Fetch incidents using `incidentApi.getAll()`
   - Fetch stats using `statsApi.getDashboard()`
   - Display in stat cards and timeline

3. **Volunteer Management** (`/app/admin/volunteer-management/page.tsx`):
   - Fetch volunteers using `volunteerApi.getAll()`
   - Implement approve/reject with `volunteerApi.approve()` / `volunteerApi.reject()`
   - Display filtered results based on status and type

## Real-Time Updates

For real-time updates, consider:
- Polling with `refetchInterval` in `useApi`
- WebSocket connection for live data
- Server-Sent Events (SSE) for real-time notifications

## Error Handling

The hooks include built-in error handling. Use the `onError` callback:

```tsx
const { data, error } = useApi(fetchFunction, {
  onError: (error) => {
    console.error('API Error:', error)
    // Show toast notification, etc.
  },
})
```

## File Uploads

For document uploads (ID, License), use the upload endpoint:

```tsx
import { uploadApi } from '@/lib/api-client'

const response = await uploadApi.uploadDocument(file, 'id', userId)
```

## Authentication

Currently using localStorage-based auth. Enhance with:
- JWT tokens
- Refresh token rotation
- Cookie-based session storage
- Add Authorization header to API requests

Example:
```tsx
const user = getAuth()
const headers = {
  Authorization: `Bearer ${user?.token}`,
}
```

---

For questions or issues, refer to the `/lib/api-client.ts` and `/hooks/useApi.ts` files for detailed implementation.
