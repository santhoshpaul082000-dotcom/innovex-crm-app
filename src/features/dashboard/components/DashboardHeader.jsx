/** Render the dashboard introduction and clarify that records are sample data. @returns {JSX.Element} */
export default function DashboardHeader({ className = 'mb-6' }) {
  return <div className={className}><p className="text-sm font-semibold uppercase tracking-[0.14em] text-indigo-700">Overview</p><h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">Dashboard</h1><p className="mt-2 text-sm text-slate-500">A snapshot of follow-ups, call activity, and lead conversion.</p></div>
}
