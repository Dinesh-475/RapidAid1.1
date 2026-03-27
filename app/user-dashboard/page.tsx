'use client'

import PrivateRoute from '@/components/PrivateRoute'
import UserDashboard from '@/components/dashboard/UserDashboard'

export default function UserDashboardRoute() {
  return (
    <PrivateRoute allowedRoles={['user']}>
      <UserDashboard />
    </PrivateRoute>
  )
}
