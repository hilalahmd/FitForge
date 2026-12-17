/**
 * Skeleton: shimmering placeholder block (aria-hidden).
 * @param {string} [className] size/shape classes
 * @param {string} [rounded='rounded-xl'] radius class
 * @param {React.CSSProperties} [style] inline style (e.g. explicit width/height)
 * @param {...any} rest forwarded to the <div>
 */
export default function Skeleton({ className = '', rounded = 'rounded-xl', style, ...props }) {
  return (
    <div
      aria-hidden="true"
      style={style}
      className={`
        shimmer-bg border border-white/50 relative overflow-hidden
        ${rounded} ${className}
      `}
      {...props}
    />
  )
}

/**
 * SkeletonCard: card-shaped placeholder.
 * @param {number} [lines=3] number of text lines
 * @param {string} [className]
 */
export function SkeletonCard({ lines = 3, className = '' }) {
  return (
    <div className={`glass-l2 p-6 rounded-[24px] space-y-4 ${className}`} aria-hidden="true">
      <Skeleton className="h-5 w-1/3 rounded-lg" />
      <div className="space-y-2.5">
        {Array.from({ length: lines }).map((_, i) => (
          <Skeleton key={i} className={`h-3.5 ${i === lines - 1 ? 'w-2/3' : 'w-full'} rounded-md`} />
        ))}
      </div>
    </div>
  )
}

/**
 * SkeletonStat: StatTile-shaped placeholder.
 * @param {string} [className]
 */
export function SkeletonStat({ className = '' }) {
  return (
    <div className={`glass-l2 p-6 rounded-[24px] space-y-3 ${className}`} aria-hidden="true">
      <div className="flex justify-between items-center">
        <Skeleton className="h-3 w-20 rounded-md" />
        <Skeleton className="h-4 w-4 rounded-full" />
      </div>
      <Skeleton className="h-9 w-28 rounded-lg" />
      <Skeleton className="h-2.5 w-16 rounded-md" />
    </div>
  )
}

/**
 * SkeletonAvatar: round placeholder.
 * @param {number} [size=48] diameter in px
 * @param {string} [className]
 */
export function SkeletonAvatar({ size = 48, className = '' }) {
  return (
    <Skeleton
      rounded="rounded-full"
      className={`shrink-0 ${className}`}
      style={{ width: `${size}px`, height: `${size}px` }}
    />
  )
}

/**
 * SkeletonTable: table-shaped placeholder.
 * @param {number} [rows=5]
 * @param {number} [cols=4]
 * @param {string} [className]
 */
export function SkeletonTable({ rows = 5, cols = 4, className = '' }) {
  return (
    <div className={`glass-l2 p-6 rounded-[24px] space-y-4 ${className}`} aria-hidden="true">
      <div className="flex justify-between items-center pb-3 border-b border-black/10">
        <Skeleton className="h-4 w-1/4 rounded-md" />
        <Skeleton className="h-8 w-24 rounded-full" />
      </div>
      <div className="space-y-3">
        {Array.from({ length: rows }).map((_, r) => (
          <div key={r} className="flex gap-4 items-center">
            {Array.from({ length: cols }).map((_, c) => (
              <Skeleton key={c} className="h-4 flex-1 rounded-md" />
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}
