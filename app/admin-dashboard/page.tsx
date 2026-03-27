'use client'

import PrivateRoute from '@/components/PrivateRoute'
import AdminDashboard from '@/components/dashboard/AdminDashboard'

export default function AdminDashboardRoute() {
  return (
    <PrivateRoute allowedRoles={['admin']}>
      <AdminDashboard />
    </PrivateRoute>
  )
}
