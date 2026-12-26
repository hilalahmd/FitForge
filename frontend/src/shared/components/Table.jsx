import EmptyState from './EmptyState'

/**
 * Table: responsive data table (table on md+, stacked cards below md).
 * @param {Array<{key?:string, header:React.ReactNode, render?:(row:any, index:number)=>React.ReactNode,
 *   className?:string, headerClassName?:string}>} [columns]
 * @param {any[]} [data]
 * @param {boolean} [loading=false] shows pulse rows
 * @param {React.ReactNode} [emptyMessage='No records found']
 * @param {React.ReactNode} [emptyTitle='No data available']
 * @param {(row:any)=>void} [onRowClick] makes rows clickable and keyboard operable (Enter/Space)
 * @param {string} [ariaLabel] accessible name for the table
 * @param {string} [className]
 */
export default function Table({
  columns = [],
  data = [],
  loading = false,
  emptyMessage = 'No records found',
  emptyTitle = 'No data available',
  onRowClick,
  ariaLabel,
  className = ''
}) {
  if (loading) {
    return (
      <div
        role="status"
        aria-label="Loading"
        className={`w-full overflow-hidden rounded-3xl glass-l2 border border-glass-border p-4 space-y-3 ${className}`}
      >
        <div className="h-10 bg-black/5 rounded-xl animate-pulse" />
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="h-14 bg-black/[0.03] rounded-xl animate-pulse" />
        ))}
      </div>
    )
  }

  if (!data || data.length === 0) {
    return (
      <div className={`w-full rounded-3xl glass-l2 border border-glass-border p-8 ${className}`}>
        <EmptyState title={emptyTitle} description={emptyMessage} />
      </div>
    )
  }

  const rowInteraction = (row) => onRowClick
    ? {
        tabIndex: 0,
        onClick: () => onRowClick(row),
        onKeyDown: (e) => {
          if (e.target !== e.currentTarget) return
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            onRowClick(row)
          }
        },
      }
    : {}

  const focusRing = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ink-950'

  return (
    <div className={`w-full rounded-3xl glass-l2 border border-glass-border overflow-hidden shadow-sm ${className}`}>
      {/* ── Desktop / Tablet Table View (>= 768px) ── */}
      {/* Focusable so keyboard users can scroll a wide table sideways */}
      <div
        className={`hidden md:block overflow-x-auto ${focusRing}`}
        tabIndex={0}
        role="region"
        aria-label={ariaLabel ? `${ariaLabel}, scrollable` : 'Scrollable table'}
      >
        <table className="w-full text-left border-collapse" aria-label={ariaLabel}>
          <thead>
            <tr className="border-b border-black/10 bg-black/[0.02]">
              {columns.map((col, idx) => (
                <th
                  key={col.key || idx}
                  scope="col"
                  className={`
                    py-4 px-6 text-[12px] font-bold uppercase tracking-[0.16em]
                    text-ink-500 font-sans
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
                {...rowInteraction(row)}
                className={`
                  h-14 transition-colors duration-150
                  hover:bg-white/60 font-sans text-sm text-ink-950
                  ${onRowClick ? `cursor-pointer ${focusRing}` : ''}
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
            {...rowInteraction(row)}
            className={`
              p-5 space-y-2.5 transition-colors duration-150
              hover:bg-white/60 font-sans
              ${onRowClick ? `cursor-pointer active:bg-white/80 ${focusRing}` : ''}
            `}
          >
            {columns.map((col, colIdx) => {
              // Primary headline/title cell (usually first column)
              if (colIdx === 0) {
                return (
                  <div key={col.key || colIdx} className="font-bold text-ink-950 text-base mb-1">
                    {col.render ? col.render(row, rowIdx) : row[col.key]}
                  </div>
                )
              }

              return (
                <div key={col.key || colIdx} className="flex items-center justify-between gap-4 text-xs">
                  <span className="font-bold uppercase tracking-[0.12em] text-ink-500">
                    {col.header}
                  </span>
                  <span className="text-ink-950 text-right font-medium">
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
