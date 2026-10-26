import React, { useState } from 'react'
import { Plus, Minus, ChevronRight, Check } from 'lucide-react'

// ── 1. Editorial Headline ────────────────────────────────────────────────────
export function EditorialHeadline({
  children,
  size = 'xl',
  as: Component = 'h1',
  behindSubject = false,
  className = '',
  ...props
}) {
  const sizes = {
    xl: 'text-[clamp(2.75rem,7vw,7rem)] leading-[0.92] tracking-[-0.04em]',
    lg: 'text-[clamp(2.25rem,4.5vw,4.5rem)] leading-[0.96] tracking-[-0.035em]',
    md: 'text-[clamp(1.5rem,2.5vw,2.5rem)] leading-[1.0] tracking-[-0.03em]',
    sm: 'text-xl sm:text-2xl leading-[1.1] tracking-[-0.02em]'
  }

  return (
    <Component
      className={`
        font-black font-['Inter_Tight'] text-[#3A3B3D] uppercase select-none
        ${sizes[size] || sizes.xl}
        ${behindSubject ? 'relative z-10' : 'relative z-20'}
        ${className}
      `}
      {...props}
    >
      {children}
    </Component>
  )
}

// ── 2. Label Box & Label Stack ───────────────────────────────────────────────
export function LabelBox({ children, className = '', ...props }) {
  return (
    <span
      className={`
        inline-block bg-[#FFFFFF] text-[#0B0B0C]
        rounded-[3px] px-3 py-1 my-0.5
        font-['Inter_Tight'] text-[11px] font-bold uppercase tracking-[0.14em]
        shadow-[0_2px_8px_rgba(11,11,12,0.06)] select-none
        ${className}
      `}
      style={{ boxDecorationBreak: 'clone', WebkitBoxDecorationBreak: 'clone' }}
      {...props}
    >
      {children}
    </span>
  )
}

export function LabelStack({ items = [], className = '' }) {
  if (!items || items.length === 0) return null
  return (
    <div className={`flex flex-col items-start gap-1 ${className}`}>
      {items.map((item, i) => (
        <LabelBox key={i}>{item}</LabelBox>
      ))}
    </div>
  )
}

// ── 3. Plus Chip & Combined Tags ─────────────────────────────────────────────
export function PlusChip({ className = '' }) {
  return (
    <span
      aria-hidden="true"
      className={`
        inline-flex items-center justify-center w-3.5 h-3.5 rounded-full
        bg-[#0B0B0C] text-white text-[9px] font-black leading-none
        shrink-0 select-none
        ${className}
      `}
    >
      +
    </span>
  )
}

export function CombinedTags({ tags = [], className = '' }) {
  if (!tags || tags.length === 0) return null
  return (
    <div className={`flex flex-wrap items-center gap-2 text-xs font-['Inter_Tight'] ${className}`}>
      {tags.map((tag, i) => (
        <React.Fragment key={i}>
          <span className="font-bold uppercase tracking-[0.12em] text-[#2A2D31]">
            {tag}
          </span>
          {i < tags.length - 1 && <PlusChip />}
        </React.Fragment>
      ))}
    </div>
  )
}

// ── 4. Meta Corner & Counter ─────────────────────────────────────────────────
export function MetaCorner({
  label = 'FITFORGE',
  current,
  total,
  className = ''
}) {
  const currentFormatted = String(current || 1).padStart(2, '0')
  const totalFormatted = String(total || 1).padStart(2, '0')

  return (
    <div className={`flex items-center justify-between w-full font-['Inter_Tight'] text-[11px] font-semibold tracking-[0.18em] uppercase text-[#55595F] ${className}`}>
      <span>{label}</span>
      {total ? <span>{`${currentFormatted} / ${totalFormatted}`}</span> : null}
    </div>
  )
}

// ── 5. Caption ───────────────────────────────────────────────────────────────
export function Caption({ children, className = '' }) {
  return (
    <p className={`font-['Inter_Tight'] text-[11px] font-medium tracking-[0.12em] uppercase text-[#55595F]/80 ${className}`}>
      {children}
    </p>
  )
}

// ── 6. Page Header ───────────────────────────────────────────────────────────
export function PageHeader({
  eyebrow,
  title,
  labelBoxText,
  action,
  meta,
  className = ''
}) {
  return (
    <div className={`flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8 pt-2 ${className}`}>
      <div className="space-y-2">
        {meta && (
          <div className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#55595F] font-['Inter_Tight']">
            {meta}
          </div>
        )}
        {eyebrow && (
          <div className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#2A2D31] font-['Inter_Tight']">
            {eyebrow}
          </div>
        )}
        <h1 className="text-3xl md:text-5xl font-black font-['Inter_Tight'] text-[#0B0B0C] tracking-tight">
          {title}
        </h1>
        {labelBoxText && (
          <div className="pt-1">
            <LabelBox>{labelBoxText}</LabelBox>
          </div>
        )}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  )
}

// ── 7. Stat Tile ─────────────────────────────────────────────────────────────
export function StatTile({
  label,
  value,
  unit,
  subtext,
  icon: Icon,
  className = ''
}) {
  return (
    <div className={`glass-l2 p-6 rounded-[24px] border border-white/70 shadow-xs flex flex-col justify-between ${className}`}>
      <div className="flex items-center justify-between gap-2 mb-3">
        <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#55595F] font-['Inter_Tight']">
          {label}
        </span>
        {Icon && (
          <div className="w-8 h-8 rounded-full bg-black/5 flex items-center justify-center text-[#0B0B0C]">
            <Icon size={16} />
          </div>
        )}
      </div>

      <div className="flex items-baseline gap-1 my-1">
        <span className="font-['Syne'] font-black text-3xl sm:text-4xl text-[#0B0B0C] tracking-tight tabular-nums">
          {value}
        </span>
        {unit && (
          <span className="font-['Inter_Tight'] text-xs font-bold uppercase tracking-wider text-[#55595F]">
            {unit}
          </span>
        )}
      </div>

      {subtext && (
        <span className="text-xs font-medium text-[#55595F] mt-2 font-['Inter_Tight']">
          {subtext}
        </span>
      )}
    </div>
  )
}

// ── 8. Macro Tile ────────────────────────────────────────────────────────────
export function MacroTile({
  name,
  current = 0,
  target = 100,
  unit = 'g',
  className = ''
}) {
  const percent = target > 0 ? Math.min(Math.round((current / target) * 100), 100) : 0

  return (
    <div className={`glass-l2 p-4 rounded-[20px] border border-white/70 flex flex-col justify-between ${className}`}>
      <div className="flex justify-between items-center text-[10px] font-bold uppercase tracking-[0.14em] text-[#55595F] font-['Inter_Tight']">
        <span>{name}</span>
        <span>{percent}%</span>
      </div>

      <div className="my-2">
        <span className="font-['Syne'] font-extrabold text-xl text-[#0B0B0C] tabular-nums">
          {current}
        </span>
        <span className="text-xs text-[#55595F] ml-1">/ {target}{unit}</span>
      </div>

      <div className="w-full h-1.5 rounded-full bg-black/10 overflow-hidden">
        <div
          className="h-full bg-[#0B0B0C] rounded-full transition-all duration-700 ease-out"
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  )
}

// ── 9. Ring (Greyscale Animated Circle) ───────────────────────────────────────
export function Ring({
  percent = 0,
  size = 64,
  strokeWidth = 5,
  label,
  value,
  className = ''
}) {
  const radius = (size - strokeWidth) / 2
  const circumference = radius * 2 * Math.PI
  const clamped = Math.min(Math.max(percent, 0), 100)
  const offset = circumference - (clamped / 100) * circumference

  return (
    <div className={`relative flex items-center justify-center shrink-0 ${className}`} style={{ width: size, height: size }}>
      <svg className="rotate-[-90deg]" width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="rgba(11, 11, 12, 0.08)"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#0B0B0C"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{ transition: 'stroke-dashoffset 1.2s cubic-bezier(0.22, 1, 0.36, 1)' }}
        />
      </svg>
      {(value !== undefined || label) && (
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          {value !== undefined && (
            <span className="font-['Syne'] font-black text-sm text-[#0B0B0C]">{value}</span>
          )}
          {label && (
            <span className="text-[9px] font-bold text-[#55595F] uppercase tracking-wider">{label}</span>
          )}
        </div>
      )}
    </div>
  )
}

// ── 10. Progress Bar ─────────────────────────────────────────────────────────
export function ProgressBar({ percent = 0, label, showValue = true, className = '' }) {
  const clamped = Math.min(Math.max(percent, 0), 100)

  return (
    <div className={`w-full flex flex-col gap-1.5 ${className}`}>
      {(label || showValue) && (
        <div className="flex items-center justify-between text-xs font-['Inter_Tight']">
          {label && (
            <span className="font-bold uppercase tracking-[0.14em] text-[#55595F] text-[11px]">
              {label}
            </span>
          )}
          {showValue && (
            <span className="font-black text-[#0B0B0C] text-[12px] tabular-nums">
              {clamped}%
            </span>
          )}
        </div>
      )}
      <div className="w-full h-2 rounded-full overflow-hidden bg-black/10">
        <div
          className="h-full rounded-full bg-[#0B0B0C] transition-all duration-700 ease-out"
          style={{ width: `${clamped}%` }}
        />
      </div>
    </div>
  )
}

// ── 11. Segmented Control / Tabs ─────────────────────────────────────────────
export function SegmentedControl({
  options = [],
  value,
  onChange,
  className = ''
}) {
  return (
    <div className={`inline-flex p-1 rounded-full bg-black/[0.06] border border-black/[0.06] ${className}`}>
      {options.map((opt) => {
        const optVal = opt.value ?? opt
        const optLabel = opt.label ?? opt
        const isActive = value === optVal

        return (
          <button
            key={optVal}
            type="button"
            onClick={() => onChange(optVal)}
            className={`
              px-4 py-2 rounded-full text-xs font-bold uppercase tracking-[0.12em]
              font-['Inter_Tight'] transition-all duration-200 cursor-pointer
              ${isActive ? 'bg-[#0B0B0C] text-white shadow-xs' : 'text-[#55595F] hover:text-[#0B0B0C]'}
            `}
          >
            {optLabel}
          </button>
        )
      })}
    </div>
  )
}

// ── 12. Accordion ────────────────────────────────────────────────────────────
export function Accordion({ items = [], className = '' }) {
  const [openIndex, setOpenIndex] = useState(0)

  return (
    <div className={`divide-y divide-black/10 glass-l2 rounded-[24px] border border-white/60 overflow-hidden ${className}`}>
      {items.map((item, i) => {
        const isOpen = openIndex === i
        return (
          <div key={i} className="transition-colors">
            <button
              type="button"
              onClick={() => setOpenIndex(isOpen ? -1 : i)}
              className="w-full py-5 px-6 flex items-center justify-between text-left font-['Inter_Tight'] cursor-pointer hover:bg-white/40 transition-colors"
            >
              <span className="font-bold text-base text-[#0B0B0C]">
                {item.title}
              </span>
              <span className="w-7 h-7 rounded-full bg-black/5 flex items-center justify-center shrink-0 ml-4 text-[#0B0B0C]">
                {isOpen ? <Minus size={14} /> : <Plus size={14} />}
              </span>
            </button>
            {isOpen && (
              <div className="px-6 pb-6 text-sm text-[#55595F] font-['Inter_Tight'] leading-relaxed animate-in fade-in duration-200">
                {item.content}
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}

// ── 13. Status Pill ──────────────────────────────────────────────────────────
export function StatusPill({ status = 'active', text, className = '' }) {
  const styles = {
    active: 'bg-[#067647]/10 text-[#067647] border-[#067647]/30',
    success: 'bg-[#067647]/10 text-[#067647] border-[#067647]/30',
    pending: 'bg-[#93370D]/10 text-[#93370D] border-[#93370D]/30',
    warning: 'bg-[#93370D]/10 text-[#93370D] border-[#93370D]/30',
    danger: 'bg-[#B42318]/10 text-[#B42318] border-[#B42318]/30',
    rejected: 'bg-[#B42318]/10 text-[#B42318] border-[#B42318]/30',
    suspended: 'bg-[#B42318]/10 text-[#B42318] border-[#B42318]/30',
    inactive: 'bg-black/5 text-[#55595F] border-black/10'
  }

  return (
    <span
      className={`
        inline-flex items-center px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-[0.14em]
        border font-['Inter_Tight'] select-none
        ${styles[status] || styles.inactive} ${className}
      `}
    >
      {text || status}
    </span>
  )
}

// ── 14. Chat Bubble ──────────────────────────────────────────────────────────
export function ChatBubble({ isUser, text, time, senderName, className = '' }) {
  return (
    <div className={`flex flex-col ${isUser ? 'items-end' : 'items-start'} mb-3 ${className}`}>
      {senderName && (
        <span className="text-[10px] font-bold uppercase tracking-wider text-[#55595F] mb-1 px-1">
          {senderName}
        </span>
      )}
      <div
        className={`
          max-w-[85%] sm:max-w-md px-4 py-3 rounded-[20px] text-sm font-['Inter_Tight'] leading-relaxed
          ${isUser
            ? 'bg-[#0B0B0C] text-white rounded-br-[4px] shadow-xs'
            : 'glass-l2 text-[#0B0B0C] border border-white/70 rounded-bl-[4px] shadow-xs'
          }
        `}
      >
        {text}
      </div>
      {time && (
        <span className="text-[10px] text-[#9EA3A9] mt-1 px-1">
          {time}
        </span>
      )}
    </div>
  )
}

// ── 15. Hero Composition ─────────────────────────────────────────────────────
export function HeroComposition({
  headline,
  labelBoxes = [],
  metaLeft = 'FITFORGE',
  metaRight,
  athleteSrc = '/images/hero/hero-full-bleed-athlete.jpg',
  athleteAlt = 'Athlete',
  children,
  className = ''
}) {
  return (
    <div className={`relative w-full overflow-hidden bg-canvas min-h-[550px] md:min-h-[640px] flex flex-col justify-between p-6 md:p-12 ${className}`}>
      {/* Top Meta Corner */}
      <div className="relative z-nav flex items-center justify-between w-full">
        <span className="meta-corner">{metaLeft}</span>
        {metaRight && <span className="meta-corner">{metaRight}</span>}
      </div>

      {/* Layer 1: Charcoal Headline Layer (z-10) */}
      <div className="relative z-headline my-auto">
        <EditorialHeadline size="xl" behindSubject={true}>
          {headline}
        </EditorialHeadline>

        {labelBoxes.length > 0 && (
          <div className="mt-4 flex flex-col items-start gap-1">
            {labelBoxes.map((txt, i) => (
              <LabelBox key={i}>{txt}</LabelBox>
            ))}
          </div>
        )}
      </div>

      {/* Layer 2: Athlete Photography (z-20) */}
      {athleteSrc && (
        <div className="absolute inset-y-0 right-0 w-full md:w-3/5 z-cutout pointer-events-none overflow-hidden select-none" aria-hidden="true">
          <img
            src={athleteSrc}
            alt={athleteAlt}
            className="w-full h-full object-cover object-right-bottom opacity-90 filter contrast-105"
          />
        </div>
      )}

      {/* Layer 3: Glass Panel Content or CTA (z-30) */}
      {children && (
        <div className="relative z-panels mt-6">
          {children}
        </div>
      )}
    </div>
  )
}
