export default function Skeleton({ className = '', rounded = 'rounded-xl' }) {
  return (
    <div
      aria-hidden="true"
      className={`
        bg-black/[0.06] border border-black/[0.04] animate-pulse
        ${rounded} ${className}
      `}
    />
  )
}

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
