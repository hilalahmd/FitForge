import Skeleton from './Skeleton'
import EmptyState from './EmptyState'

export default function Table({
  columns = [],
  data = [],
  loading = false,
  emptyMessage = 'No records found',
  emptyTitle = 'No data available',
  onRowClick,
  className = ''
}) {
  if (loading) {
    return (
      <div className={`w-full overflow-hidden rounded-[24px] glass-l2 border border-white/60 p-4 space-y-3 ${className}`}>
        <div className="h-10 bg-black/5 rounded-xl animate-pulse" />
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="h-14 bg-black/[0.03] rounded-xl animate-pulse" />
        ))}
      </div>
    )
  }

  if (!data || data.length === 0) {
    return (
      <div className={`w-full rounded-[24px] glass-l2 border border-white/60 p-8 ${className}`}>
        <EmptyState title={emptyTitle} description={emptyMessage} />
      </div>
    )
  }

  return (
    <div className={`w-full rounded-[24px] glass-l2 border border-white/60 overflow-hidden shadow-sm ${className}`}>
      {/* ── Desktop / Tablet Table View (>= 768px) ── */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-black/10 bg-black/[0.02]">
              {columns.map((col, idx) => (
                <th
                  key={col.key || idx}
                  className={`
                    py-4 px-6 text-[11px] font-bold uppercase tracking-[0.16em]
                    text-[#55595F] font-['Inter_Tight']
                    ${col.headerClassName || ''}
                  `}
                >
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-black/5">
            {data.map((row, rowIdx) => (
              <tr
                key={row._id || row.id || rowIdx}
                onClick={() => onRowClick?.(row)}
                className={`
                  h-14 transition-colors duration-150
                  hover:bg-white/60 font-['Inter_Tight'] text-sm text-[#0B0B0C]
                  ${onRowClick ? 'cursor-pointer' : ''}
                `}
              >
                {columns.map((col, colIdx) => (
                  <td key={col.key || colIdx} className={`py-4 px-6 ${col.className || ''}`}>
                    {col.render ? col.render(row, rowIdx) : row[col.key]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* ── Mobile Stacked Cards View (< 768px) ── */}
      <div className="md:hidden divide-y divide-black/10">
        {data.map((row, rowIdx) => (
          <div
            key={row._id || row.id || rowIdx}
            onClick={() => onRowClick?.(row)}
            className={`
              p-5 space-y-2.5 transition-colors duration-150
              hover:bg-white/60 font-['Inter_Tight']
              ${onRowClick ? 'cursor-pointer active:bg-white/80' : ''}
            `}
          >
            {columns.map((col, colIdx) => {
              // Primary headline/title cell (usually first column)
              if (colIdx === 0) {
                return (
                  <div key={col.key || colIdx} className="font-bold text-[#0B0B0C] text-base mb-1">
                    {col.render ? col.render(row, rowIdx) : row[col.key]}
                  </div>
                )
              }

              return (
                <div key={col.key || colIdx} className="flex items-center justify-between gap-4 text-xs">
                  <span className="font-bold uppercase tracking-[0.12em] text-[#55595F]">
                    {col.header}
                  </span>
                  <span className="text-[#0B0B0C] text-right font-medium">
                    {col.render ? col.render(row, rowIdx) : row[col.key]}
                  </span>
                </div>
              )
            })}
          </div>
        ))}
      </div>
    </div>
  )
}
