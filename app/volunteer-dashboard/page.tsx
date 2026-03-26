'use client'

import PrivateRoute from '@/components/PrivateRoute'
import VolunteerDashboard from '@/pages/VolunteerDashboard'

export default function VolunteerDashboardRoute() {
  return (
    <PrivateRoute allowedRoles={['volunteer']}>
      <VolunteerDashboard />
    </PrivateRoute>
  )
}

