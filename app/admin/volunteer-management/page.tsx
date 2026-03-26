'use client'

import { useEffect, useState } from 'react'
import { useAuth } from '@/hooks/useAuth'
import { useRouter } from 'next/navigation'
import { motion } from 'framer-motion'
import { LogOut, ArrowLeft, Search } from 'lucide-react'
import Link from 'next/link'

interface Volunteer {
  id: string
  name: string
  email: string
  status: 'verified' | 'pending' | 'rejected'
  type: 'standard' | 'delivery'
  verificationDate?: string
}

export default function VolunteerManagement() {
  const { user, isLoading, requireAdmin, logout } = useAuth()
  const router = useRouter()
  const [filterType, setFilterType] = useState<'all' | 'standard' | 'delivery' | 'pending'>('all')
  const [searchTerm, setSearchTerm] = useState('')
  const [volunteers, setVolunteers] = useState<Volunteer[]>([])

  useEffect(() => {
    if (!isLoading && !requireAdmin()) {
      router.push('/auth/login')
    }
  }, [isLoading, requireAdmin, router])

  // Mock volunteers data - will be replaced with real API data
  useEffect(() => {
    // This will be replaced with actual API call in Phase 6
    setVolunteers([])
  }, [])

  const filterVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: { staggerChildren: 0.05 },
    },
  }

  const itemVariants = {
    hidden: { opacity: 0, y: 10 },
    visible: { opacity: 1, y: 0 },
  }

  const filteredVolunteers = volunteers.filter((v) => {
    const matchesSearch = v.name.toLowerCase().includes(searchTerm.toLowerCase())
    if (filterType === 'all') return matchesSearch
    if (filterType === 'pending') return matchesSearch && v.status === 'pending'
    return matchesSearch && v.type === filterType
  })

  if (isLoading) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 2, repeat: Infinity, ease: 'linear' }}
          className="w-12 h-12 border-2 border-blue-500 border-t-transparent rounded-full"
        />
      </div>
    )
  }

  if (!user || user.role !== 'admin') {
    return null
  }

  return (
    <div className="min-h-screen bg-black text-white">
      {/* Navigation */}
      <nav className="border-b border-white/10 p-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link href="/admin/dashboard" className="p-2 hover:bg-white/10 rounded-lg transition-colors">
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <h1 className="text-2xl font-bold">Volunteer Management</h1>
          </div>
          <button
            onClick={logout}
            className="flex items-center gap-2 px-4 py-2 bg-red-500/20 hover:bg-red-500/30 border border-red-500/50 rounded-lg transition-colors"
          >
            <LogOut className="w-4 h-4" />
            Logout
          </button>
        </div>
      </nav>

      {/* Content */}
      <div className="max-w-7xl mx-auto p-4 sm:p-8">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8"
        >
          <h2 className="text-3xl font-bold mb-2">Manage Volunteers</h2>
          <p className="text-white/60">View and manage verified volunteers and pending applications</p>
        </motion.div>

        {/* Stats */}
        <motion.div
          variants={filterVariants}
          initial="hidden"
          animate="visible"
          className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8"
        >
          {[
            { label: 'Total Volunteers', count: volunteers.length },
            { label: 'Verified', count: volunteers.filter((v) => v.status === 'verified').length },
            { label: 'Pending', count: volunteers.filter((v) => v.status === 'pending').length },
            { label: 'Delivery Drivers', count: volunteers.filter((v) => v.type === 'delivery').length },
          ].map((stat, i) => (
            <motion.div key={i} variants={itemVariants} whileHover={{ scale: 1.02 }}>
              <div className="bg-white/5 border border-white/10 rounded-lg p-4">
                <div className="text-white/40 text-sm">{stat.label}</div>
                <div className="text-2xl font-bold text-white mt-1">{stat.count}</div>
              </div>
            </motion.div>
          ))}
        </motion.div>

        {/* Filters and Search */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="bg-white/5 border border-white/10 rounded-lg p-6 mb-8"
        >
          <div className="space-y-4">
            {/* Search */}
            <div className="relative">
              <Search className="absolute left-3 top-3 w-5 h-5 text-white/40" />
              <input
                type="text"
                placeholder="Search volunteers..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2 bg-white/10 border border-white/10 rounded-lg text-white placeholder:text-white/40 focus:outline-none focus:border-blue-500"
              />
            </div>

            {/* Filter Buttons */}
            <div className="flex flex-wrap gap-2">
              {(['all', 'standard', 'delivery', 'pending'] as const).map((filter) => (
                <motion.button
                  key={filter}
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={() => setFilterType(filter)}
                  className={`px-4 py-2 rounded-lg transition-colors ${
                    filterType === filter
                      ? 'bg-blue-500 text-white'
                      : 'bg-white/10 text-white/60 hover:bg-white/20'
                  }`}
                >
                  {filter === 'all' && 'All'}
                  {filter === 'standard' && 'Standard Volunteers'}
                  {filter === 'delivery' && 'Delivery Drivers'}
                  {filter === 'pending' && 'Pending Verification'}
                </motion.button>
              ))}
            </div>
          </div>
        </motion.div>

        {/* Volunteers List */}
        {filteredVolunteers.length === 0 ? (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="bg-white/5 border border-white/10 rounded-lg p-12 text-center"
          >
            <p className="text-white/60">No volunteers found</p>
            <p className="text-white/40 text-sm mt-2">Volunteers will appear here once they register and verify</p>
          </motion.div>
        ) : (
          <motion.div
            variants={filterVariants}
            initial="hidden"
            animate="visible"
            className="space-y-3"
          >
            {filteredVolunteers.map((volunteer) => (
              <motion.div
                key={volunteer.id}
                variants={itemVariants}
                whileHover={{ scale: 1.01, translateX: 4 }}
                className="bg-white/5 border border-white/10 rounded-lg p-4 flex items-center justify-between hover:border-blue-500/50 transition-colors"
              >
                <div className="flex-1">
                  <h3 className="font-semibold text-white">{volunteer.name}</h3>
                  <p className="text-sm text-white/60">{volunteer.email}</p>
                  <div className="flex gap-2 mt-2">
                    <span
                      className={`text-xs px-2 py-1 rounded ${
                        volunteer.type === 'delivery'
                          ? 'bg-cyan-500/20 text-cyan-400'
                          : 'bg-blue-500/20 text-blue-400'
                      }`}
                    >
                      {volunteer.type === 'delivery' ? 'Delivery Driver' : 'Standard Volunteer'}
                    </span>
                    <span
                      className={`text-xs px-2 py-1 rounded ${
                        volunteer.status === 'verified'
                          ? 'bg-green-500/20 text-green-400'
                          : volunteer.status === 'pending'
                          ? 'bg-yellow-500/20 text-yellow-400'
                          : 'bg-red-500/20 text-red-400'
                      }`}
                    >
                      {volunteer.status === 'verified' && 'Verified'}
                      {volunteer.status === 'pending' && 'Pending'}
                      {volunteer.status === 'rejected' && 'Rejected'}
                    </span>
                  </div>
                </div>
                <div className="flex gap-2">
                  <motion.button
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    className="px-4 py-2 bg-green-500/20 hover:bg-green-500/30 border border-green-500/50 text-green-400 rounded-lg text-sm transition-colors"
                  >
                    Approve
                  </motion.button>
                  <motion.button
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    className="px-4 py-2 bg-red-500/20 hover:bg-red-500/30 border border-red-500/50 text-red-400 rounded-lg text-sm transition-colors"
                  >
                    Reject
                  </motion.button>
                </div>
              </motion.div>
            ))}
          </motion.div>
        )}
      </div>
    </div>
  )
}
