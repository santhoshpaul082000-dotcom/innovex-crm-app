import Card from '../../../components/common/Card.jsx'

/** Show brief table and chart placeholders while local dashboard data is prepared. @returns {JSX.Element} */
export default function DashboardSkeleton() {
  /** Render a single animated placeholder row. @param {number} index @returns {JSX.Element} */
  function renderRow(index) {
    return <div key={index} className="flex gap-3 border-t border-slate-100 px-4 py-4"><span className="h-4 w-20 animate-pulse rounded bg-slate-100" /><span className="h-4 w-36 animate-pulse rounded bg-slate-100" /><span className="h-4 w-24 animate-pulse rounded bg-slate-100" /></div>
  }
  return <div aria-label="Loading dashboard data" aria-busy="true" className="space-y-6">
    <section><div className="mb-3 h-6 w-48 animate-pulse rounded bg-slate-200" /><Card className="overflow-hidden">{[0,1,2].map(renderRow)}</Card></section>
    <section><div className="mb-3 h-6 w-52 animate-pulse rounded bg-slate-200" /><Card className="overflow-hidden">{[0,1,2].map(renderRow)}</Card></section>
    <section><div className="mb-3 h-6 w-44 animate-pulse rounded bg-slate-200" /><Card className="h-72 animate-pulse bg-slate-100" /></section>
    <section><div className="mb-3 h-6 w-48 animate-pulse rounded bg-slate-200" /><Card className="h-64 animate-pulse bg-slate-100" /></section>
  </div>
}
