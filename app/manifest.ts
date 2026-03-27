import type { MetadataRoute } from 'next'

// ✅ PHASE 1 – PWA-ready baseline manifest
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'RapidAid SOS Platform',
    short_name: 'RapidAid',
    description: 'Emergency coordination, live routing, and verified responder dispatch.',
    start_url: '/',
    display: 'standalone',
    background_color: '#050505',
    theme_color: '#050505',
    lang: 'en',
  }
}
