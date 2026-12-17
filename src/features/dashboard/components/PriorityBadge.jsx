const priorityStyles = { High: 'bg-rose-50 text-rose-700 ring-rose-600/15', Medium: 'bg-amber-50 text-amber-700 ring-amber-600/15', Low: 'bg-slate-100 text-slate-600 ring-slate-500/10' }

/** Display a lead's priority using consistent accessible color and text labels. @param {{priority: string}} props @returns {JSX.Element} */
export default function PriorityBadge({ priority }) {
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${priorityStyles[priority] || priorityStyles.Low}`}>{priority || 'Unassigned'}</span>
}
