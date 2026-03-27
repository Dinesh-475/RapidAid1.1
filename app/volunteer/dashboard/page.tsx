'use client'

import { useMemo, useRef, useState } from 'react'
import { useInView, motion } from 'framer-motion'
import { Sidebar } from '@/components/dashboard/sidebar'
import { DispatchAlertsTab } from '@/components/dashboard/dispatch-alerts-tab'
import { BadgesTab } from '@/components/dashboard/badges-tab'
import { MapPin, Clipboard, User, Settings, Bell, Trophy, Award } from 'lucide-react'
import { useAuth } from '@/hooks/useAuth'
import { useCountUp } from '@/hooks/useCountUp'

export default function VolunteerDashboardPage() {
  const [activeTab, setActiveTab] = useState<
    'alerts' | 'tracking' | 'badges' | 'leaderboard' | 'history' | 'profile' | 'settings'
  >('alerts')
  const { user } = useAuth()

  const statsRef = useRef<HTMLDivElement | null>(null)
  const statsInView = useInView(statsRef, { once: true, margin: '-80px' })

  const totalResponses = useCountUp({ target: 42, start: statsInView })
  const points = useCountUp({ target: 1280, start: statsInView })
  const rank = useCountUp({ target: 4, start: statsInView })
  const badgesEarned = useCountUp({ target: 6, start: statsInView })

  const [unreadCount, setUnreadCount] = useState(3)

  const volunteers = useMemo(() => {
    const base = [
      { id: 'v1', name: 'Astra', points: 1640 },
      { id: 'v2', name: 'Niko', points: 1585 },
      { id: 'v3', name: 'Maya', points: 1420 },
      { id: 'v4', name: 'You', points: 1280 },
      { id: 'v5', name: 'Kaito', points: 1190 },
      { id: 'v6', name: 'Rina', points: 1075 },
      { id: 'v7', name: 'Omar', points: 995 },
      { id: 'v8', name: 'Zara', points: 870 },
      { id: 'v9', name: 'Kenji', points: 820 },
      { id: 'v10', name: 'Ivy', points: 760 },
    ]
    return base
  }, [])

  const renderContent = () => {
    switch (activeTab) {
      case 'alerts':
        return (
          <DispatchAlertsTab
            onIncomingAlert={() => setUnreadCount((c) => Math.min(99, c + 1))}
          />
        )
      case 'tracking':
        return (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
            <h2 className="font-syne font-700 text-2xl text-white mb-6">Live Tracking</h2>
            <div className="card-base p-12 text-center space-y-4">
              <MapPin className="w-12 h-12 text-gray-600 mx-auto" />
              <div>
                <p className="font-dm-sans text-white font-600">No active responses</p>
                <p className="font-dm-sans text-gray-400 text-sm">Your location tracking will appear here when you accept an alert.</p>
              </div>
            </div>
          </motion.div>
        )
      case 'badges':
        return <BadgesTab />
      case 'leaderboard':
        return (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-syne font-700 text-2xl text-white">Volunteer Leaderboard</h2>
                <p className="font-dm-sans text-sm text-white/60 mt-1">City-wide rankings (demo)</p>
              </div>
              <Trophy className="w-6 h-6 text-red-primary" />
            </div>

            <div className="card-base p-4">
              <div className="space-y-2">
                {volunteers.map((v, idx) => {
                  const isYou = v.name === 'You'
                  return (
                    <motion.div
                      key={v.id}
                      initial={{ opacity: 0, x: 18 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ duration: 0.35, delay: idx * 0.03 }}
                      className={`flex items-center justify-between gap-3 p-3 rounded-xl border ${
                        isYou
                          ? 'border-red-primary/40 bg-red-primary/10'
                          : 'border-[rgba(255,255,255,0.07)] bg-bg-elevated/5'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className={`w-10 h-10 rounded-xl flex items-center justify-center font-jetbrains-mono text-xl ${
                            isYou ? 'text-red-primary' : 'text-white/70'
                          }`}
                        >
                          <motion.span
                            key={idx + 1}
                            initial={{ scale: 0.9 }}
                            animate={{ scale: 1 }}
                            transition={{ duration: 0.25 }}
                          >
                            {idx + 1}
                          </motion.span>
                        </div>
                        <div>
                          <p className={`font-dm-sans font-600 ${isYou ? 'text-white' : 'text-white/80'}`}>{v.name}</p>
                          <p className="font-dm-sans text-xs text-white/50">Rank tier</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="font-jetbrains-mono text-red-bright text-lg tabular-nums">{v.points}</p>
                        <p className="font-dm-sans text-xs text-white/50">points</p>
                      </div>
                    </motion.div>
                  )
                })}
              </div>
            </div>
          </motion.div>
        )
      case 'history':
        return (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
            <h2 className="font-syne font-700 text-2xl text-white mb-6">Incident History</h2>
            <div className="card-base p-4">
              <div className="space-y-3">
                {[
                  { type: 'Road Accident', when: '12m ago', status: 'ongoing' },
                  { type: 'Burns', when: '2h ago', status: 'completed' },
                  { type: 'Heart Attack', when: '1d ago', status: 'cancelled' },
                  { type: 'Fall Injury', when: '3d ago', status: 'completed' },
                ].map((it, idx) => (
                  <motion.div
                    key={idx}
                    initial={{ opacity: 0, x: 12 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.35, delay: idx * 0.03 }}
                    className="flex items-center justify-between gap-3 p-3 rounded-xl border border-[rgba(255,255,255,0.07)] bg-bg-elevated/5"
                  >
                    <div>
                      <p className="font-dm-sans font-600 text-white">{it.type}</p>
                      <p className="font-dm-sans text-xs text-white/55 mt-1">{it.when}</p>
                    </div>
                    <span
                      className={`px-3 py-1 rounded-full text-xs font-dm-sans font-600 ${
                        it.status === 'completed'
                          ? 'bg-green-safe/15 border border-green-safe/30 text-green-safe'
                          : it.status === 'ongoing'
                            ? 'bg-red-primary/15 border border-red-primary/30 text-red-primary'
                            : 'bg-gray-600/40 border border-gray-600/40 text-gray-300'
                      }`}
                    >
                      {it.status.toUpperCase()}
                    </span>
                  </motion.div>
                ))}
              </div>
            </div>
          </motion.div>
        )
      case 'profile':
        return (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
            <h2 className="font-syne font-700 text-2xl text-white mb-6">Profile</h2>
            <div className="card-base p-12 text-center space-y-4">
              <User className="w-12 h-12 text-gray-600 mx-auto" />
              <div>
                <p className="font-dm-sans text-white font-600">Profile management coming soon</p>
                <p className="font-dm-sans text-gray-400 text-sm">Edit your profile information here.</p>
              </div>
            </div>
          </motion.div>
        )
      case 'settings':
        return (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
            <h2 className="font-syne font-700 text-2xl text-white mb-6">Settings</h2>
            <div className="card-base p-12 text-center space-y-4">
              <Settings className="w-12 h-12 text-gray-600 mx-auto" />
              <div>
                <p className="font-dm-sans text-white font-600">Settings coming soon</p>
                <p className="font-dm-sans text-gray-400 text-sm">Manage your preferences and notifications.</p>
              </div>
            </div>
          </motion.div>
        )
      default:
        return null
    }
  }

  return (
    <div className="min-h-screen bg-black">
      {/* Sidebar */}
      <Sidebar activeTab={activeTab} onTabChange={(tab) => setActiveTab(tab as typeof activeTab)} />

      {/* Main Content */}
      <main className="md:ml-80">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="p-6 md:p-8 max-w-5xl"
        >
          {/* Top Stat Band + Notification Bell */}
          <div className="flex items-start justify-between gap-4 mb-6">
            <div>
              <p className="font-dm-sans text-xs text-white/60 uppercase tracking-wider">Volunteer Command Center</p>
              <h1 className="font-syne text-3xl uppercase tracking-widest">RapidAid</h1>
            </div>

            <button
              type="button"
              onClick={() => setUnreadCount(0)}
              className="relative px-3 py-2 rounded-xl border border-[rgba(255,255,255,0.07)] bg-bg-elevated/5 hover:bg-bg-elevated/10 transition-all"
            >
              <Bell className="w-5 h-5 text-white/70" />
              {unreadCount > 0 ? (
                <span className="absolute -top-2 -right-2 min-w-6 h-6 px-1 rounded-full bg-red-primary text-white font-jetbrains-mono text-xs flex items-center justify-center">
                  {unreadCount}
                </span>
              ) : null}
            </button>
          </div>

          <div ref={statsRef} className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
            <div className="card-base p-4 text-center">
              <p className="font-jetbrains-mono font-600 text-2xl text-white tabular-nums">
                {totalResponses}
              </p>
              <p className="font-dm-sans text-xs text-white/60">Total Responses</p>
            </div>
            <div className="card-base p-4 text-center">
              <p className="font-jetbrains-mono font-600 text-2xl text-white tabular-nums">
                {points}
              </p>
              <p className="font-dm-sans text-xs text-white/60">Points</p>
            </div>
            <div className="card-base p-4 text-center">
              <p className="font-jetbrains-mono font-600 text-2xl text-white tabular-nums">
                {rank}
              </p>
              <p className="font-dm-sans text-xs text-white/60">Rank</p>
            </div>
            <div className="card-base p-4 text-center">
              <p className="font-jetbrains-mono font-600 text-2xl text-white tabular-nums">
                {badgesEarned}
              </p>
              <p className="font-dm-sans text-xs text-white/60">Badges Earned</p>
            </div>
          </div>

          {renderContent()}
        </motion.div>
      </main>

      {/* Mobile Navigation */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="fixed bottom-0 left-0 right-0 md:hidden bg-bg-card border-t border-[rgba(255,255,255,0.07)] p-4"
      >
        <div className="flex justify-around items-center gap-2">
          {[
            { id: 'alerts', icon: Bell, label: 'Alerts' },
            { id: 'leaderboard', icon: Trophy, label: 'Rank' },
            { id: 'badges', icon: Award, label: 'Badges' },
            { id: 'profile', icon: User, label: 'Profile' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as typeof activeTab)}
              className={`flex flex-col items-center gap-1 py-2 px-3 rounded-lg transition-all ${
                activeTab === tab.id
                  ? 'bg-red-primary/20 text-red-primary'
                  : 'text-gray-400 hover:text-white'
              }`}
            >
              <tab.icon className="w-5 h-5" />
              <span className="font-dm-sans text-xs font-600">{tab.label}</span>
            </button>
          ))}
        </div>
      </motion.div>

      {/* Mobile Bottom Padding */}
      <div className="md:hidden h-28" />
    </div>
  )
}
