'use client'

import { useEffect, useState } from 'react'
import { useAuth } from '@/hooks/useAuth'
import { useRouter } from 'next/navigation'
import { motion } from 'framer-motion'
import { LogOut, Users, AlertTriangle, Clock, Zap, TrendingUp } from 'lucide-react'
import Link from 'next/link'
import { AnimatedStatCard } from '@/components/dashboard/animated-stats'
import { ActivityTimeline, TimelineEvent } from '@/components/dashboard/activity-timeline'
import { ActivityLogTable } from '@/components/admin/activity-log-table'

export default function AdminDashboard() {
  const { user, isLoading, requireAdmin, logout } = useAuth()
  const router = useRouter()
  const [recentIncidents, setRecentIncidents] = useState<TimelineEvent[]>([])

  useEffect(() => {
    if (!isLoading && !requireAdmin()) {
      router.push('/auth/login')
    }
  }, [isLoading, requireAdmin, router])

  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: { staggerChildren: 0.1 },
    },
  }

  const itemVariants = {
    hidden: { opacity: 0, y: 20 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.5 } },
  }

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
          <h1 className="text-2xl font-bold">RapidAid Admin</h1>
          <div className="flex items-center gap-4">
            <Link
              href="/admin/volunteer-management"
              className="flex items-center gap-2 px-4 py-2 bg-blue-500/20 hover:bg-blue-500/30 border border-blue-500/50 rounded-lg transition-colors"
            >
              <Users className="w-4 h-4" />
              Volunteers
            </Link>
            <button
              onClick={() => {
                logout()
                router.push('/auth/login')
              }}
              className="flex items-center gap-2 px-4 py-2 bg-red-500/20 hover:bg-red-500/30 border border-red-500/50 rounded-lg transition-colors"
            >
              <LogOut className="w-4 h-4" />
              Logout
            </button>
          </div>
        </div>
      </nav>

      {/* Content */}
      <motion.div
        variants={containerVariants}
        initial="hidden"
        animate="visible"
        className="max-w-7xl mx-auto p-4 sm:p-8"
      >
        {/* Welcome Card */}
        <motion.div variants={itemVariants} className="bg-white/5 border border-white/10 rounded-lg p-8 mb-8">
          <h2 className="text-3xl font-bold mb-2">Welcome, Admin {user.name}!</h2>
          <p className="text-white/60">Manage incidents, volunteers, and emergency coordination</p>
          <p className="text-white/40 text-sm mt-2">Email: {user.email}</p>
        </motion.div>

        {/* Dashboard Stats */}
        <motion.div variants={itemVariants} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <AnimatedStatCard
            label="Active Incidents"
            value="--"
            icon={<AlertTriangle className="w-6 h-6" />}
            color="red"
            delay={0}
          />
          <AnimatedStatCard
            label="Verified Volunteers"
            value="--"
            icon={<Users className="w-6 h-6" />}
            color="blue"
            delay={0.1}
          />
          <AnimatedStatCard
            label="Pending Verification"
            value="--"
            icon={<Clock className="w-6 h-6" />}
            color="cyan"
            delay={0.2}
          />
          <AnimatedStatCard
            label="Avg Response Time"
            value="--"
            icon={<TrendingUp className="w-6 h-6" />}
            color="green"
            delay={0.3}
          />
        </motion.div>

        {/* Recent Incidents */}
        <motion.div variants={itemVariants} className="bg-white/5 border border-white/10 rounded-lg p-6">
          <h3 className="text-xl font-bold text-white mb-6">Recent Incidents</h3>
          <ActivityTimeline events={recentIncidents} isLoading={false} />
        </motion.div>

        <motion.div variants={itemVariants} className="bg-white/5 border border-white/10 rounded-lg p-6 mt-6">
          <h3 className="text-xl font-bold text-white mb-6">Activity / Audit Logs</h3>
          <ActivityLogTable />
        </motion.div>
      </motion.div>
    </div>
  )
}
