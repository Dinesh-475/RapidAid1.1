'use client'

import { motion } from 'framer-motion'
import { Award, Bell, Navigation, Trophy, Clipboard, User, Settings, Zap } from 'lucide-react'
import { useState } from 'react'

interface SidebarProps {
  activeTab: string
  onTabChange: (tab: string) => void
}

const navItems = [
  { id: 'alerts', label: 'Dispatch Alerts', icon: Bell },
  { id: 'tracking', label: 'Live Tracking', icon: Navigation },
  { id: 'leaderboard', label: 'Leaderboard', icon: Trophy },
  { id: 'badges', label: 'Badges & Points', icon: Award },
  { id: 'history', label: 'Incident History', icon: Clipboard },
  { id: 'profile', label: 'Profile', icon: User },
  { id: 'settings', label: 'Settings', icon: Settings },
] as Array<{
  id: string
  label: string
  icon: typeof Bell
  badge?: string | number
}>

export function Sidebar({ activeTab, onTabChange }: SidebarProps) {
  const [isAvailable, setIsAvailable] = useState(true)

  return (
    <motion.aside
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      className="hidden md:flex md:fixed md:left-0 md:top-0 md:h-screen md:w-80 bg-bg-card border-r border-[rgba(255,255,255,0.07)] flex-col pt-8 pb-8 px-6 overflow-y-auto"
    >
      {/* Profile Card */}
      <motion.div
        initial={{ scale: 0.95 }}
        animate={{ scale: 1 }}
        className="card-base p-4 mb-6"
      >
        <div className="flex items-center gap-3">
          <div className="w-14 h-14 rounded-full bg-bg-elevated flex items-center justify-center text-gray-500 font-syne font-800 text-lg">
            —
          </div>
          <div className="flex-1">
            <div className="h-4 w-24 bg-bg-elevated rounded animate-pulse" />
          </div>
        </div>
      </motion.div>

      {/* Availability Toggle */}
      <motion.div
        initial={{ scale: 0.95 }}
        animate={{ scale: 1 }}
        className="card-base p-4 mb-6"
      >
        <button
          onClick={() => setIsAvailable(!isAvailable)}
          className={`w-full flex items-center justify-between px-3 py-2 rounded-lg transition-all ${
            isAvailable
              ? 'bg-green-safe/20 border border-green-safe text-green-safe'
              : 'bg-bg-elevated border border-[rgba(255,255,255,0.07)] text-gray-400'
          }`}
        >
          <span className="font-dm-sans font-600 text-sm flex items-center gap-2">
            <span className={`w-2 h-2 rounded-full ${isAvailable ? 'bg-green-safe' : 'bg-gray-600'}`}></span>
            {isAvailable ? 'Available for Dispatch' : 'Off Duty'}
          </span>
          <motion.div
            animate={{ x: isAvailable ? 4 : -4 }}
            className={`w-4 h-4 rounded border ${isAvailable ? 'bg-green-safe' : 'bg-gray-600'}`}
          />
        </button>
      </motion.div>

      {/* Navigation */}
      <nav className="space-y-2 flex-1">
        {navItems.map((item, i) => {
          const Icon = item.icon
          const isActive = activeTab === item.id

          return (
            <motion.button
              key={item.id}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: i * 0.05 }}
              onClick={() => onTabChange(item.id)}
              className={`w-full flex items-center justify-between px-4 py-3 rounded-xl transition-all ${
                isActive
                  ? 'bg-red-primary/15 border border-l-4 border-l-red-primary text-white'
                  : 'text-gray-400 hover:bg-bg-elevated hover:text-white'
              }`}
            >
              <div className="flex items-center gap-3">
                <Icon className="w-5 h-5" />
                <span className="font-dm-sans font-500 text-sm">{item.label}</span>
              </div>
              {item.badge && (
                <motion.span
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  className="bg-red-primary text-white text-xs font-dm-sans font-600 px-2 py-1 rounded-full"
                >
                  {item.badge}
                </motion.span>
              )}
            </motion.button>
          )
        })}
      </nav>

      {/* Footer */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.3 }}
        className="pt-4 border-t border-[rgba(255,255,255,0.07)]"
      >
        <div className="flex items-center gap-2 px-4 py-2 rounded-lg bg-bg-subtle text-sm">
          <Zap className="w-4 h-4 text-gray-500" />
          <p className="font-dm-sans text-xs text-gray-400">
            <span className="text-white font-600">Streak: 0 days</span>
          </p>
        </div>
      </motion.div>
    </motion.aside>
  )
}
