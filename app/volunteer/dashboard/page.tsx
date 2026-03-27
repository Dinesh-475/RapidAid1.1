import { redirect } from 'next/navigation'

// ✅ PHASE 1 – Legacy volunteer route alias now redirects to the canonical App Router dashboard
export default function LegacyVolunteerDashboardRedirect() {
  redirect('/volunteer-dashboard')
}
