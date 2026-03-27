'use client'

import PrivateRoute from '@/components/PrivateRoute'
import DriverDashboard from '@/pages/DriverDashboard'

export default function DriverDashboardRoute() {
  return (
    <PrivateRoute allowedRoles={['driver']}>
      <DriverDashboard />
    </PrivateRoute>
  )
}
