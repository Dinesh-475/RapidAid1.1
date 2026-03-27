import { redirect } from 'next/navigation'

// ✅ PHASE 1 – Legacy admin route alias now redirects to the canonical App Router dashboard
export default function LegacyAdminDashboardRedirect() {
  redirect('/admin-dashboard')
}
