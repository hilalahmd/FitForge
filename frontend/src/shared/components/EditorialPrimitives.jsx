import React, { useId, useState } from 'react'
import { Plus, Minus } from 'lucide-react'

// Shared editorial primitives. Each component accepts the prop names its
// callers actually use (aliases listed in the JSDoc), so pages written against
// slightly different APIs still render what they pass.

// ── 1. Editorial Headline ────────────────────────────────────────────────────
/**
 * EditorialHeadline: uppercase charcoal display heading.
 * @param {React.ReactNode} children
 * @param {'xl'|'lg'|'md'|'sm'|'display-xl'|'display-l'|'display-m'|'display-s'} [size='xl']
 *   xl..sm are fluid clamp sizes; display-* use the design-token type scale.
 * @param {'left'|'center'|'right'} [align] text alignment (not forwarded to the DOM)
 * @param {string|React.ElementType} [as='h1']
 * @param {boolean} [behindSubject=false] place on the headline layer (z-10) instead of z-20
 * @param {string} [className]
 * @param {...any} rest forwarded to the heading element
 */
export function EditorialHeadline({
  children,
  size = 'xl',
  as: Component = 'h1',
  align,
  behindSubject = false,
  className = '',
  ...props
}) {
  const sizes = {
    xl: 'text-[clamp(2.75rem,7vw,7rem)] leading-[0.92] tracking-[-0.04em]',
    lg: 'text-[clamp(2.25rem,4.5vw,4.5rem)] leading-[0.96] tracking-[-0.035em]',
    md: 'text-[clamp(1.5rem,2.5vw,2.5rem)] leading-[1.0] tracking-[-0.03em]',
    sm: 'text-xl sm:text-2xl leading-[1.1] tracking-[-0.02em]',
    'display-xl': 'text-display-xl',
    'display-l': 'text-display-l',
    'display-m': 'text-display-m',
    'display-s': 'text-display-s',
  }
  const aligns = { left: 'text-left', center: 'text-center', right: 'text-right' }

  return (
    <Component
      className={`
        font-black font-sans text-[#3A3B3D] uppercase select-none
        ${sizes[size] || sizes.xl}
        ${aligns[align] || ''}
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
/**
 * LabelBox: solid white label rectangle hugging uppercase text.
 * @param {React.ReactNode} [children] label content
 * @param {React.ReactNode} [text] alias for children (used when children are absent)
 * @param {string} [className]
 * @param {...any} rest forwarded to the <span>
 */
export function LabelBox({ children, text, className = '', ...props }) {
  return (
    <span
      className={`
        inline-block bg-[#FFFFFF] text-[#0B0B0C]
        rounded-[3px] px-3 py-1 my-0.5
        font-sans text-[12px] font-bold uppercase tracking-[0.14em]
        shadow-[0_2px_8px_rgba(11,11,12,0.06)] select-none
        ${className}
      `}
      style={{ boxDecorationBreak: 'clone', WebkitBoxDecorationBreak: 'clone' }}
      {...props}
    >
      {children ?? text}
    </span>
  )
}

/**
 * LabelStack: vertical stack of LabelBoxes.
 * @param {React.ReactNode[]} [items] label contents
 * @param {React.ReactNode[]} [labels] alias for items
 * @param {string} [className]
 */
export function LabelStack({ items, labels, className = '' }) {
  const list = items ?? labels ?? []
  if (!list || list.length === 0) return null
  return (
    <div className={`flex flex-col items-start gap-1 ${className}`}>
      {list.map((item, i) => (
        <LabelBox key={i}>{item}</LabelBox>
      ))}
    </div>
  )
}

// ── 3. Plus Chip & Combined Tags ─────────────────────────────────────────────
/**
 * PlusChip: 14px black circle with a white "+" (decorative, aria-hidden).
 * @param {string} [className]
 */
export function PlusChip({ className = '' }) {
  return (
    <span
      aria-hidden="true"
      className={`
        inline-flex items-center justify-center w-3.5 h-3.5 rounded-full
        bg-[#0B0B0C] text-white text-[10px] font-black leading-none
        shrink-0 select-none
        ${className}
      `}
    >
      +
    </span>
  )
}

/**
 * CombinedTags: inline tags joined by PlusChips.
 * @param {React.ReactNode[]} [tags]
 * @param {string} [className]
 */
export function CombinedTags({ tags = [], className = '' }) {
  if (!tags || tags.length === 0) return null
  return (
    <div className={`flex flex-wrap items-center gap-2 text-xs font-sans ${className}`}>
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
/**
 * MetaCorner: small uppercase meta row, brand/section on the left, counter on the right.
 * Left text:  leftText ?? section ?? label (default "FITFORGE").
 * Right text: rightText ?? counter ?? "current / total" (zero-padded, only when total is set).
 * @param {React.ReactNode} [label='FITFORGE']
 * @param {React.ReactNode} [leftText] alias for label
 * @param {React.ReactNode} [section] alias for label
 * @param {React.ReactNode} [rightText] right-hand text
 * @param {React.ReactNode} [counter] alias for rightText
 * @param {number} [current] step number for the counter
 * @param {number} [total] step count for the counter
 * @param {string} [className]
 */
export function MetaCorner({
  label = 'FITFORGE',
  leftText,
  section,
  rightText,
  counter,
  current,
  total,
  className = ''
}) {
  const left = leftText ?? section ?? label
  let right = rightText ?? counter ?? null
  if (right == null && total) {
    const currentFormatted = String(current || 1).padStart(2, '0')
    const totalFormatted = String(total).padStart(2, '0')
    right = `${currentFormatted} / ${totalFormatted}`
  }

  return (
    <div className={`flex items-center justify-between gap-4 w-full font-sans text-[12px] font-semibold tracking-[0.18em] uppercase text-[#3F4247] ${className}`}>
      <span>{left}</span>
      {right != null && right !== '' ? <span className="text-right">{right}</span> : null}
    </div>
  )
}

// ── 5. Caption ───────────────────────────────────────────────────────────────
/**
 * Caption: small uppercase caption line.
 * @param {React.ReactNode} children
 * @param {string} [className]
 */
export function Caption({ children, className = '' }) {
  return (
    <p className={`font-sans text-[12px] font-medium tracking-[0.12em] uppercase text-[#55595F] ${className}`}>
      {children}
    </p>
  )
}

// ── 6. Page Header ───────────────────────────────────────────────────────────
/**
 * PageHeader: page title block with optional eyebrow, description and action slot.
 * @param {React.ReactNode} [eyebrow] small uppercase line above the title
 * @param {React.ReactNode} title
 * @param {React.ReactNode} [subtitle] description line under the title
 * @param {React.ReactNode} [description] alias for subtitle
 * @param {React.ReactNode} [callout] description line under the title (alias used by client/trainer pages)
 * @param {React.ReactNode} [labelBoxText] rendered in a LabelBox under the title
 * @param {React.ReactNode} [action] right-aligned slot (buttons, MetaCorner...)
 * @param {React.ReactNode} [meta] tiny line above the eyebrow
 * @param {string} [className]
 */
export function PageHeader({
  eyebrow,
  title,
  subtitle,
  description,
  callout,
  labelBoxText,
  action,
  meta,
  className = ''
}) {
  const lead = subtitle ?? description
  return (
    <div className={`flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8 pt-2 ${className}`}>
      <div className="space-y-2 min-w-0">
        {meta && (
          <div className="text-[12px] font-bold uppercase tracking-[0.18em] text-[#55595F] font-sans">
            {meta}
          </div>
        )}
        {eyebrow && (
          <div className="text-[12px] font-bold uppercase tracking-[0.18em] text-[#2A2D31] font-sans">
            {eyebrow}
          </div>
        )}
        <h1 className="text-3xl md:text-5xl font-black font-sans text-[#0B0B0C] tracking-tight">
          {title}
        </h1>
        {lead && (
          <p className="text-sm md:text-base text-[#55595F] font-sans font-medium leading-relaxed max-w-2xl">
            {lead}
          </p>
        )}
        {callout && (
          <p className="text-sm md:text-base text-[#55595F] font-sans font-medium leading-relaxed max-w-2xl">
            {callout}
          </p>
        )}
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
/**
 * StatTile: glass tile with a label, a large numeral and an optional secondary line.
 * @param {React.ReactNode} label
 * @param {React.ReactNode} value
 * @param {React.ReactNode} [unit] small unit after the value
 * @param {React.ReactNode} [subtext] secondary line under the value
 * @param {React.ReactNode} [meta] alias for subtext
 * @param {React.ReactNode} [sublabel] alias for subtext
 * @param {React.ReactNode} [sub] alias for subtext
 * @param {React.ElementType|React.ReactElement} [icon] icon component (e.g. a lucide icon) or element
 * @param {string} [className]
 */
export function StatTile({
  label,
  value,
  unit,
  subtext,
  meta,
  sublabel,
  sub,
  icon: Icon,
  className = ''
}) {
  const secondary = subtext ?? sublabel ?? sub ?? meta
  let iconNode = null
  if (React.isValidElement(Icon)) iconNode = Icon
  else if (Icon) iconNode = <Icon size={16} aria-hidden="true" />

  return (
    <div className={`glass-l2 p-6 rounded-[24px] border border-white/70 shadow-xs flex flex-col justify-between ${className}`}>
      <div className="flex items-center justify-between gap-2 mb-3">
        <span className="text-[12px] font-bold uppercase tracking-[0.16em] text-[#55595F] font-sans">
          {label}
        </span>
        {iconNode && (
          <div className="w-8 h-8 rounded-full bg-black/5 flex items-center justify-center text-[#0B0B0C]">
            {iconNode}
          </div>
        )}
      </div>

      <div className="flex items-baseline gap-1 my-1">
        <span className="font-syne font-black text-3xl sm:text-4xl text-[#0B0B0C] tracking-tight tabular-nums">
          {value}
        </span>
        {unit && (
          <span className="font-sans text-xs font-bold uppercase tracking-wider text-[#55595F]">
            {unit}
          </span>
        )}
      </div>

      {secondary != null && secondary !== '' && (
        <span className="text-xs font-medium text-[#55595F] mt-2 font-sans">
          {secondary}
        </span>
      )}
    </div>
  )
}

// ── 8. Macro Tile ────────────────────────────────────────────────────────────
/**
 * MacroTile: macro-nutrient progress tile.
 * @param {React.ReactNode} name
 * @param {number} [current=0]
 * @param {number} [target=100]
 * @param {string} [unit='g']
 * @param {string} [className]
 */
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
      <div className="flex justify-between items-center text-[12px] font-bold uppercase tracking-[0.14em] text-[#55595F] font-sans">
        <span>{name}</span>
        <span>{percent}%</span>
      </div>

      <div className="my-2">
        <span className="font-syne font-extrabold text-xl text-[#0B0B0C] tabular-nums">
          {current}
        </span>
        <span className="text-xs text-[#55595F] ml-1">/ {target}{unit}</span>
      </div>

      <div
        className="w-full h-1.5 rounded-full bg-black/10 overflow-hidden"
        role="progressbar"
        aria-label={typeof name === 'string' ? name : 'Progress'}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
      >
        <div
          className="h-full bg-[#0B0B0C] rounded-full transition-all duration-700 ease-out"
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  )
}

// ── 9. Ring (Greyscale Animated Circle) ───────────────────────────────────────
/**
 * Ring: circular progress indicator.
 * @param {number} [percent=0]
 * @param {number} [size=64] diameter in px
 * @param {number} [strokeWidth=5]
 * @param {React.ReactNode} [label] small label under the value
 * @param {React.ReactNode} [value] centre value
 * @param {string} [className]
 */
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
      <svg className="rotate-[-90deg]" width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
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
            <span className="font-syne font-black text-sm text-[#0B0B0C]">{value}</span>
          )}
          {label && (
            <span className="text-[12px] leading-none font-bold text-[#55595F] uppercase tracking-wider">{label}</span>
          )}
        </div>
      )}
    </div>
  )
}

// ── 10. Progress Bar ─────────────────────────────────────────────────────────
/**
 * ProgressBar: horizontal progress bar with optional label and percentage.
 * @param {number} [percent=0]
 * @param {React.ReactNode} [label]
 * @param {boolean} [showValue=true]
 * @param {string} [className]
 */
export function ProgressBar({ percent = 0, label, ariaLabel, showValue = true, className = '' }) {
  const clamped = Math.min(Math.max(percent, 0), 100)

  return (
    <div className={`w-full flex flex-col gap-1.5 ${className}`}>
      {(label || showValue) && (
        <div className="flex items-center justify-between text-xs font-sans">
          {label && (
            <span className="font-bold uppercase tracking-[0.14em] text-[#55595F] text-[12px]">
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
      <div
        className="w-full h-2 rounded-full overflow-hidden bg-black/10"
        role="progressbar"
        aria-label={ariaLabel || (typeof label === 'string' ? label : 'Progress')}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={clamped}
      >
        <div
          className="h-full rounded-full bg-[#0B0B0C] transition-all duration-700 ease-out"
          style={{ width: `${clamped}%` }}
        />
      </div>
    </div>
  )
}

// ── 11. Segmented Control / Tabs ─────────────────────────────────────────────
/**
 * SegmentedControl: pill toggle group.
 * @param {Array<string|{value:any,label:React.ReactNode}>} [options]
 * @param {any} value currently selected value
 * @param {(value:any)=>void} onChange
 * @param {string} [ariaLabel] accessible name for the group
 * @param {string} [className]
 */
export function SegmentedControl({
  options = [],
  value,
  onChange,
  ariaLabel,
  className = ''
}) {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className={`inline-flex p-1 rounded-full bg-black/[0.06] border border-black/[0.06] ${className}`}
    >
      {options.map((opt) => {
        const optVal = opt.value ?? opt
        const optLabel = opt.label ?? opt
        const isActive = value === optVal

        return (
          <button
            key={optVal}
            type="button"
            aria-pressed={isActive}
            onClick={() => onChange?.(optVal)}
            className={`
              px-4 py-2 rounded-full text-xs font-bold uppercase tracking-[0.12em]
              font-sans transition-all duration-200 cursor-pointer
              focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B0B0C] focus-visible:ring-offset-2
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
function AccordionRow({ title, content, isOpen, onToggle }) {
  const baseId = useId()
  const buttonId = `${baseId}-trigger`
  const panelId = `${baseId}-panel`

  return (
    <div className="transition-colors">
      <h3 className="m-0">
        <button
          id={buttonId}
          type="button"
          aria-expanded={isOpen}
          aria-controls={panelId}
          onClick={onToggle}
          className="w-full py-5 px-6 flex items-center justify-between text-left font-sans cursor-pointer hover:bg-white/40 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#0B0B0C]"
        >
          <span className="font-bold text-base text-[#0B0B0C]">
            {title}
          </span>
          <span aria-hidden="true" className="w-7 h-7 rounded-full bg-black/5 flex items-center justify-center shrink-0 ml-4 text-[#0B0B0C]">
            {isOpen ? <Minus size={14} /> : <Plus size={14} />}
          </span>
        </button>
      </h3>
      <div
        id={panelId}
        role="region"
        aria-labelledby={buttonId}
        hidden={!isOpen}
        className="px-6 pb-6 text-sm text-[#55595F] font-sans leading-relaxed animate-in fade-in"
      >
        {isOpen ? content : null}
      </div>
    </div>
  )
}

/**
 * Accordion: disclosure list. Two calling styles are supported:
 *  1. List:   <Accordion items={[{ title, content }]} />  (first item open by default)
 *  2. Single: <Accordion title="Question" defaultOpen>answer</Accordion>
 * @param {Array<{title:React.ReactNode, content:React.ReactNode}>} [items]
 * @param {React.ReactNode} [title] single-item mode: trigger text
 * @param {React.ReactNode} [children] single-item mode: panel content
 * @param {React.ReactNode} [content] single-item mode: alias for children
 * @param {boolean|number} [defaultOpen] single mode: open initially (default false);
 *   list mode: index of the initially open item (default 0, -1 for none)
 * @param {string} [className]
 */
export function Accordion({ items, title, children, content, defaultOpen, className = '' }) {
  const list = Array.isArray(items) && items.length > 0
    ? items
    : (title != null || children != null || content != null)
      ? [{ title, content: children ?? content }]
      : []
  const singleMode = !(Array.isArray(items) && items.length > 0)

  const initialIndex = singleMode
    ? (defaultOpen ? 0 : -1)
    : (typeof defaultOpen === 'number' ? defaultOpen : defaultOpen === false ? -1 : 0)
  const [openIndex, setOpenIndex] = useState(initialIndex)

  if (list.length === 0) return null

  return (
    <div className={`divide-y divide-black/10 glass-l2 rounded-[24px] border border-white/60 overflow-hidden ${className}`}>
      {list.map((item, i) => (
        <AccordionRow
          key={i}
          title={item.title}
          content={item.content}
          isOpen={openIndex === i}
          onToggle={() => setOpenIndex(openIndex === i ? -1 : i)}
        />
      ))}
    </div>
  )
}

// ── 13. Status Pill ──────────────────────────────────────────────────────────
const STATUS_TONE_STYLES = {
  success: 'bg-status-success/10 text-status-success border-status-success/30',
  warning: 'bg-status-warning/10 text-status-warning border-status-warning/30',
  danger: 'bg-status-danger/10 text-status-danger border-status-danger/30',
  neutral: 'bg-black/5 text-[#55595F] border-black/10',
}

const STATUS_TONE_ALIASES = {
  success: 'success', active: 'success', approved: 'success', paid: 'success',
  processed: 'success', resolved: 'success', completed: 'success', verified: 'success',
  confirmed: 'success',
  warning: 'warning', pending: 'warning', processing: 'warning', review: 'warning',
  in_review: 'warning', scheduled: 'warning',
  danger: 'danger', error: 'danger', rejected: 'danger', suspended: 'danger', failed: 'danger',
  cancelled: 'danger', canceled: 'danger', banned: 'danger', overdue: 'danger',
  neutral: 'neutral', default: 'neutral', inactive: 'neutral', expired: 'neutral',
  info: 'neutral', draft: 'neutral', muted: 'neutral',
}

function resolveTone(key) {
  if (key == null) return null
  return STATUS_TONE_ALIASES[String(key).toLowerCase().trim()] || null
}

/**
 * StatusPill: coloured status chip. Colour comes from `variant` if given,
 * otherwise from `status`; unknown values render neutral grey.
 * Text shown: children ?? text ?? label ?? status.
 * @param {string} [status] raw status (active, pending, rejected, suspended, paid, expired...)
 * @param {'success'|'warning'|'danger'|'neutral'|string} [variant] explicit tone (any status alias also works)
 * @param {React.ReactNode} [text] display text
 * @param {React.ReactNode} [label] alias for text
 * @param {React.ReactNode} [children] display text (highest priority)
 * @param {string} [className]
 */
export function StatusPill({ status, variant, text, label, children, className = '' }) {
  const tone = resolveTone(variant) || resolveTone(status) || 'neutral'
  const content = children ?? text ?? label ?? status

  return (
    <span
      className={`
        inline-flex items-center px-3 py-1 rounded-full text-[12px] leading-tight font-bold uppercase tracking-[0.12em]
        border font-sans select-none whitespace-nowrap
        ${STATUS_TONE_STYLES[tone]} ${className}
      `}
    >
      {content}
    </span>
  )
}

// ── 14. Chat Bubble ──────────────────────────────────────────────────────────
/**
 * ChatBubble: single chat message bubble.
 * @param {boolean} [isUser] right-aligned dark bubble when true
 * @param {React.ReactNode} text
 * @param {React.ReactNode} [time]
 * @param {React.ReactNode} [senderName]
 * @param {string} [className]
 */
export function ChatBubble({ isUser, text, time, senderName, className = '' }) {
  return (
    <div className={`flex flex-col ${isUser ? 'items-end' : 'items-start'} mb-3 ${className}`}>
      {senderName && (
        <span className="text-[12px] font-bold uppercase tracking-wider text-[#55595F] mb-1 px-1">
          {senderName}
        </span>
      )}
      <div
        className={`
          max-w-[85%] sm:max-w-md px-4 py-3 rounded-[20px] text-sm font-sans leading-relaxed
          ${isUser
            ? 'bg-[#0B0B0C] text-white rounded-br-[4px] shadow-xs'
            : 'glass-l2 text-[#0B0B0C] border border-white/70 rounded-bl-[4px] shadow-xs'
          }
        `}
      >
        {text}
      </div>
      {time && (
        <span className="text-[12px] text-[#55595F] mt-1 px-1">
          {time}
        </span>
      )}
    </div>
  )
}

// ── 15. Hero Composition ─────────────────────────────────────────────────────
const HERO_DEFAULT_IMAGE = '/images/hero/hero-athlete-cutout.png'

/**
 * HeroComposition: layered editorial hero (canvas, headline, photo, content).
 * If the requested image fails to load it falls back to the default cutout,
 * and if that fails too the photo layer is removed (no broken-image icon).
 * @param {React.ReactNode} headline
 * @param {string} [headlineSize='xl'] any EditorialHeadline size (xl, lg, display-xl, ...)
 * @param {React.ReactNode[]} [labelBoxes] LabelBox lines under the headline
 * @param {React.ReactNode[]} [labels] alias for labelBoxes
 * @param {React.ReactNode} [caption] caption line under the labels
 * @param {React.ReactNode} [metaLeft='FITFORGE']
 * @param {React.ReactNode} [metaRight]
 * @param {string|null} [athleteSrc] photo URL (public/ path); pass null for no photo
 * @param {string|null} [imageSrc] alias for athleteSrc
 * @param {string} [athleteAlt] img alt; the photo layer is aria-hidden (decorative), so this is optional
 * @param {React.ReactNode} [children] glass panel / CTA content (z-30)
 * @param {string} [className]
 */
export function HeroComposition({
  headline,
  headlineSize = 'xl',
  labelBoxes,
  labels,
  caption,
  metaLeft = 'FITFORGE',
  metaRight,
  athleteSrc,
  imageSrc,
  athleteAlt,
  children,
  className = ''
}) {
  const labelList = labelBoxes ?? labels ?? []
  const requested = imageSrc !== undefined ? imageSrc : athleteSrc !== undefined ? athleteSrc : HERO_DEFAULT_IMAGE
  const [failed, setFailed] = useState([])
  const candidates = requested
    ? [...new Set([requested, HERO_DEFAULT_IMAGE])].filter((src) => !failed.includes(src))
    : []
  const src = candidates[0]

  return (
    <div className={`relative w-full overflow-hidden bg-canvas min-h-[550px] md:min-h-[640px] flex flex-col justify-between p-6 md:p-12 ${className}`}>
      {/* Top Meta Corner */}
      <div className="relative z-nav flex items-center justify-between gap-4 w-full">
        <span className="meta-corner">{metaLeft}</span>
        {metaRight && <span className="meta-corner text-right">{metaRight}</span>}
      </div>

      {/* Layer 1: Charcoal Headline Layer (z-10) */}
      <div className="relative z-headline my-auto">
        <EditorialHeadline size={headlineSize} behindSubject={true}>
          {headline}
        </EditorialHeadline>

        {labelList.length > 0 && (
          <div className="mt-4 flex flex-col items-start gap-1">
            {labelList.map((txt, i) => (
              <LabelBox key={i}>{txt}</LabelBox>
            ))}
          </div>
        )}

        {caption && (
          <p className="mt-4 max-w-md text-sm sm:text-base font-medium leading-relaxed text-[#55595F] font-sans">
            {caption}
          </p>
        )}
      </div>

      {/* Layer 2: Athlete Photography (z-20), decorative */}
      {src && (
        <div className="absolute inset-y-0 right-0 w-full md:w-3/5 z-cutout pointer-events-none overflow-hidden select-none" aria-hidden="true">
          <img
            src={src}
            alt={athleteAlt ?? ''}
            onError={() => setFailed((prev) => [...prev, src])}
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
