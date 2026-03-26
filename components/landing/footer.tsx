'use client'

import { motion } from 'framer-motion'
import Link from 'next/link'
import { Zap } from 'lucide-react'

export function Footer() {
  return (
    <footer className="w-full bg-black border-t border-[rgba(255,255,255,0.05)]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 md:py-16 space-y-8">
        {/* Logo and Tagline */}
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-red-primary flex items-center justify-center">
              <Zap className="w-5 h-5 text-white" />
            </div>
            <span className="font-syne font-800 text-white text-lg tracking-widest">GOLDEN HOUR</span>
          </div>
          <p className="font-dm-sans text-gray-400 max-w-lg">
            We turn every trained person and every vehicle near an accident into an emergency responder.
          </p>
        </div>

        {/* Links */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
          <div className="space-y-2">
            <h3 className="font-dm-sans font-600 text-white text-sm uppercase tracking-wider">Product</h3>
            <Link href="#" className="block font-dm-sans text-gray-400 hover:text-white transition-colors">
              Emergency Response
            </Link>
            <Link href="#" className="block font-dm-sans text-gray-400 hover:text-white transition-colors">
              Volunteer Program
            </Link>
            <Link href="#" className="block font-dm-sans text-gray-400 hover:text-white transition-colors">
              For Hospitals
            </Link>
          </div>

          <div className="space-y-2">
            <h3 className="font-dm-sans font-600 text-white text-sm uppercase tracking-wider">Company</h3>
            <Link href="#" className="block font-dm-sans text-gray-400 hover:text-white transition-colors">
              About Us
            </Link>
            <Link href="#" className="block font-dm-sans text-gray-400 hover:text-white transition-colors">
              Blog
            </Link>
            <Link href="#" className="block font-dm-sans text-gray-400 hover:text-white transition-colors">
              Contact
            </Link>
          </div>

          <div className="space-y-2">
            <h3 className="font-dm-sans font-600 text-white text-sm uppercase tracking-wider">Legal</h3>
            <Link href="#" className="block font-dm-sans text-gray-400 hover:text-white transition-colors">
              Privacy Policy
            </Link>
            <Link href="#" className="block font-dm-sans text-gray-400 hover:text-white transition-colors">
              Terms of Service
            </Link>
            <Link href="#" className="block font-dm-sans text-gray-400 hover:text-white transition-colors">
              Good Samaritan Law
            </Link>
          </div>

          <div className="space-y-2">
            <h3 className="font-dm-sans font-600 text-white text-sm uppercase tracking-wider">Social</h3>
            <Link href="#" className="block font-dm-sans text-gray-400 hover:text-white transition-colors">
              Twitter
            </Link>
            <Link href="#" className="block font-dm-sans text-gray-400 hover:text-white transition-colors">
              LinkedIn
            </Link>
            <Link href="#" className="block font-dm-sans text-gray-400 hover:text-white transition-colors">
              Instagram
            </Link>
          </div>
        </div>

        {/* Bottom */}
        <motion.div
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          transition={{ duration: 0.6 }}
          className="border-t border-[rgba(255,255,255,0.05)] pt-8"
        >
          <p className="font-dm-sans text-center text-gray-400 text-sm">
            All dispatches protected under Good Samaritan Law, India. Golden Hour © 2025. All rights reserved.
          </p>
        </motion.div>
      </div>
    </footer>
  )
}
