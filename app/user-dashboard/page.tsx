'use client'

import PrivateRoute from '@/components/PrivateRoute'
import UserDashboard from '@/pages/UserDashboard'

export default function UserDashboardRoute() {
  return (
    <PrivateRoute allowedRoles={['user']}>
      <UserDashboard />
    </PrivateRoute>
  )
}

