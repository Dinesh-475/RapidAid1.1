import { redirect } from 'next/navigation'

// ✅ PHASE 1 – Legacy user route alias now redirects to the canonical App Router dashboard
export default function LegacyUserDashboardRedirect() {
  redirect('/user-dashboard')
}
