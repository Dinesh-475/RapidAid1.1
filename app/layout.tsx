import type { Metadata } from 'next'
import { Bebas_Neue, DM_Sans, DM_Mono } from 'next/font/google'
import { Analytics } from '@vercel/analytics/next'
import { Toaster as SonnerToaster } from 'sonner'
import './globals.css'
import { Toaster } from '@/components/ui/toaster'

const syne = Bebas_Neue({
  subsets: ['latin'],
  weight: ['400'],
  variable: '--font-syne',
})

const dmSans = DM_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-dm-sans',
})

// Keep the existing className contract `font-jetbrains-mono`,
// but wire it to DM Mono to match the spec.
const jetbrainsMono = DM_Mono({
  subsets: ['latin'],
  weight: ['400', '500'],
  variable: '--font-jetbrains-mono',
})

export const metadata: Metadata = {
  title: 'RapidAid - Emergency Response',
  description: 'Fast, coordinated emergency response and volunteer coordination',
  generator: 'v0.app',
  icons: {
    icon: [
      {
        url: '/icon-light-32x32.png',
        media: '(prefers-color-scheme: light)',
      },
      {
        url: '/icon-dark-32x32.png',
        media: '(prefers-color-scheme: dark)',
      },
      {
        url: '/icon.svg',
        type: 'image/svg+xml',
      },
    ],
    apple: '/apple-icon.png',
  },
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${syne.variable} ${dmSans.variable} ${jetbrainsMono.variable}`}
      style={{ colorScheme: 'dark' }}
    >
      <body className="bg-black font-sans antialiased text-white">
        <div className="relative z-[1]">
          {children}
          <Analytics />
        </div>
        <Toaster />
        <SonnerToaster
          position="top-right"
          richColors
          closeButton
          theme="dark"
          toastOptions={{
            style: {
              background: 'rgba(10,10,10,0.96)',
              color: '#fff',
              border: '1px solid rgba(255,255,255,0.12)',
            },
          }}
        />
        <div aria-hidden className="ra-noise" />
      </body>
    </html>
  )
}
