'use client'

import { Navbar } from '@/components/landing/navbar'
import { Hero } from '@/components/landing/hero'
import { HowItWorks } from '@/components/landing/how-it-works'
import { SeverityDemo } from '@/components/landing/severity-demo'
import { VolunteerCTA } from '@/components/landing/volunteer-cta'
import { Footer } from '@/components/landing/footer'

export default function LandingPage() {
  return (
    <main className="w-full overflow-hidden">
      <Navbar />
      <Hero />
      <HowItWorks />
      <SeverityDemo />
      <VolunteerCTA />
      <Footer />
    </main>
  )
}
