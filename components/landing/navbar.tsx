'use client'

import { useState } from 'react'
import Link from 'next/link'
import { motion } from 'framer-motion'
import { Menu, X } from 'lucide-react'

export function Navbar() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  const navLinks = [
    { label: 'How It Works', href: '#how-it-works' },
    { label: 'Volunteers', href: '#volunteers' },
    { label: 'Hospitals', href: '#hospitals' },
    { label: 'About', href: '#about' },
  ]

  return (
    <nav className="fixed top-0 left-0 right-0 z-50 backdrop-blur-xl border-b border-[rgba(255,255,255,0.05)] bg-[rgba(8,8,8,0.8)]">
      <div className="px-6 py-4 max-w-7xl mx-auto flex items-center justify-between">
        {/* Logo */}
        <Link href="/" className="flex items-center gap-3 group">
          <div className="relative w-8 h-8 flex items-center justify-center">
            <svg
              className="w-full h-full text-white"
              viewBox="0 0 100 100"
              xmlns="http://www.w3.org/2000/svg"
              strokeWidth="4"
              fill="none"
              stroke="currentColor"
            >
              {/* ECG heartbeat line */}
              <motion.path
                d="M 10 50 L 30 50 L 35 30 L 40 50 L 50 50 L 55 40 L 60 50 L 90 50"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 1.5, ease: 'easeInOut' }}
              />
              {/* Heart dot */}
              <motion.circle
                cx="50"
                cy="50"
                r="3"
                fill="currentColor"
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ delay: 0.8 }}
              />
            </svg>
          </div>
          {/* RapidAid Wordmark */}
          <div className="relative hidden sm:block">
            {/* Glass Container */}
            <div
              className="absolute rounded-lg"
              style={{
                inset: '-4px -12px',
                background: 'linear-gradient(135deg, rgba(255,255,255,0.06) 0%, rgba(255,255,255,0.02) 50%, rgba(255,255,255,0.04) 100%)',
                backdropFilter: 'blur(12px) saturate(180%)',
                WebkitBackdropFilter: 'blur(12px) saturate(180%)',
                border: '1px solid rgba(255,255,255,0.12)',
                boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.1), 0 4px 24px rgba(255,255,255,0.08)',
              }}
            />
            {/* Blue/Cyan Glow Filter */}
            <div
              style={{
                filter: 'drop-shadow(0 0 8px rgba(255, 255, 255, 0.15))',
              }}
            >
              <motion.span
                className="relative font-syne font-800 text-lg text-white"
                style={{
                  letterSpacing: '0.15em',
                }}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.8 }}
              >
                RAPIDAID
              </motion.span>
            </div>
          </div>
        </Link>

        {/* Desktop Navigation */}
        <div className="hidden md:flex items-center gap-8">
          {navLinks.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="font-dm-sans font-500 text-gray-400 hover:text-white relative group text-sm"
            >
              {link.label}
              <span className="absolute bottom-0 left-0 w-0 h-0.5 bg-white group-hover:w-full transition-all duration-300"></span>
            </a>
          ))}
        </div>

        {/* CTA Buttons */}
        <div className="flex items-center gap-3">
          {/* Mobile Menu Button */}
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="md:hidden p-2 hover:bg-[#1A1A1A] rounded-lg transition-colors"
          >
            {mobileMenuOpen ? (
              <X className="w-6 h-6 text-white" />
            ) : (
              <Menu className="w-6 h-6 text-white" />
            )}
          </button>

          {/* Desktop Buttons */}
          <div className="hidden sm:flex gap-3">
            <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
              <Link
                href="/auth/login"
                className="px-4 py-2 border border-blue-bright text-blue-bright hover:bg-blue-bright hover:text-white font-dm-sans font-600 rounded-lg transition-all duration-200 text-sm"
              >
                Login
              </Link>
            </motion.div>
            <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
              <Link
                href="/emergency"
                className="px-4 py-2 bg-red-bright text-white font-dm-sans font-600 rounded-lg hover:shadow-lg hover:shadow-red-500/50 transition-all duration-200 text-sm"
              >
                Emergency
              </Link>
            </motion.div>
          </div>
        </div>
      </div>

      {/* Mobile Menu */}
      {mobileMenuOpen && (
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -20 }}
          className="md:hidden absolute top-full left-0 right-0 bg-bg-card border-b border-[rgba(255,255,255,0.05)] p-4 space-y-4"
        >
          {navLinks.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="block font-dm-sans text-gray-400 hover:text-white py-2"
              onClick={() => setMobileMenuOpen(false)}
            >
              {link.label}
            </a>
          ))}
          <div className="pt-4 border-t border-[rgba(255,255,255,0.05)] space-y-2">
            <Link
              href="/auth/login"
              className="block px-4 py-2 border border-blue-bright text-blue-bright text-center rounded-lg"
              onClick={() => setMobileMenuOpen(false)}
            >
              Login
            </Link>
            <Link
              href="/emergency"
              className="block px-4 py-2 bg-red-bright text-white text-center rounded-lg"
              onClick={() => setMobileMenuOpen(false)}
            >
              Emergency
            </Link>
          </div>
        </motion.div>
      )}
    </nav>
  )
}
