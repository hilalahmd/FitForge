import React from 'react'
import { Shield, Dumbbell, Award, Briefcase, Zap, CheckCircle2 } from 'lucide-react'

export const DEMO_PRESETS = [
  {
    role: 'user',
    badge: 'Member / Athlete',
    email: 'alex.member@fitforge.dev',
    pass: 'FitForgeDemo#2026',
    icon: Dumbbell,
    accent: 'border-emerald-500/30 text-emerald-600 bg-emerald-500/10',
    hoverBorder: 'hover:border-emerald-500/60',
    description: 'Workouts, AI Food Scanner, Biometrics & Coach Chat'
  },
  {
    role: 'trainer',
    badge: 'Certified Coach',
    email: 'sarah.coach@fitforge.dev',
    pass: 'FitForgeDemo#2026',
    icon: Award,
    accent: 'border-amber-500/30 text-amber-600 bg-amber-500/10',
    hoverBorder: 'hover:border-amber-500/60',
    description: 'Client Rosters, Workout/Diet Builder & Video Sessions'
  },
  {
    role: 'admin',
    badge: 'Gym Director / Admin',
    email: 'marcus.admin@fitforge.dev',
    pass: 'FitForgeDemo#2026',
    icon: Shield,
    accent: 'border-violet-500/30 text-violet-600 bg-violet-500/10',
    hoverBorder: 'hover:border-violet-500/60',
    description: 'Full Revenue Analytics, Trainer Approvals & Audits'
  }
]

export default function QuickDemoBar({ onSelectRole, loading = false, activeRole = null }) {
  return (
    <div className="w-full mb-6 p-4 rounded-2xl bg-white/80 dark:bg-zinc-950/80 border border-line backdrop-blur-xl shadow-lg relative overflow-hidden transition-all">
      {/* Header bar */}
      <div className="flex items-center justify-between pb-3 mb-3 border-b border-line">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-ink-950/5 dark:bg-white/10 text-ink-950 dark:text-white">
            <Zap size={14} className="fill-current" />
          </div>
          <div>
            <span className="text-xs font-black tracking-wider uppercase text-ink-950 font-syne">
              Recruiter Fast-Pass Access
            </span>
            <p className="text-[11px] text-ink-500">
              1-click instant login credentials for testing each role
            </p>
          </div>
        </div>
        <span className="text-[10px] font-mono tracking-widest px-2 py-0.5 rounded-full bg-ink-950 text-white dark:bg-white dark:text-ink-950 uppercase font-bold">
          Demo Sandbox
        </span>
      </div>

      {/* Role buttons grid */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        {DEMO_PRESETS.map((preset) => {
          const Icon = preset.icon
          const isSelected = activeRole === preset.role

          return (
            <button
              key={preset.role}
              type="button"
              disabled={loading}
              onClick={() => onSelectRole(preset)}
              className={`group text-left p-3 rounded-xl border transition-all duration-200 outline-none
                ${preset.hoverBorder}
                ${
                  isSelected
                    ? 'border-ink-950 bg-ink-950 text-white shadow-md'
                    : 'border-line bg-white/60 dark:bg-zinc-900/40 hover:bg-white dark:hover:bg-zinc-900/80 text-ink-950'
                }
                ${loading ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'}
              `}
            >
              <div className="flex items-center justify-between mb-1.5">
                <div className="flex items-center gap-1.5">
                  <div className={`p-1 rounded-lg ${isSelected ? 'bg-white/20 text-white' : 'bg-ink-950/5 text-ink-950'}`}>
                    <Icon size={14} />
                  </div>
                  <span className="text-xs font-bold font-syne truncate">
                    {preset.badge}
                  </span>
                </div>
                {isSelected && <CheckCircle2 size={13} className="text-emerald-400 shrink-0" />}
              </div>

              <p className={`text-[10px] leading-snug line-clamp-2 ${isSelected ? 'text-zinc-300' : 'text-ink-500'}`}>
                {preset.description}
              </p>
            </button>
          )
        })}
      </div>
    </div>
  )
}
