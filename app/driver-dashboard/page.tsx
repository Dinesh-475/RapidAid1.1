'use client'

import PrivateRoute from '@/components/PrivateRoute'
import DriverDashboard from '@/components/dashboard/DriverDashboard'

export default function DriverDashboardRoute() {
  return (
    <PrivateRoute allowedRoles={['driver']}>
      <DriverDashboard />
    </PrivateRoute>
  )
}
