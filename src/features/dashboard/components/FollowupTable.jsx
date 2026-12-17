import Card from '../../../components/common/Card.jsx'
import PriorityBadge from './PriorityBadge.jsx'
import TableActions from './TableActions.jsx'

const baseHeaders = ['Lead ID', 'Lead Name', 'Phone Number']

/** Render either today's scheduled follow-ups or overdue follow-ups in a responsive table. @param {{title: string, rows: Array, type: 'today'|'expired', onView: Function, onEdit: Function}} props @returns {JSX.Element} */
export default function FollowupTable({ title, rows, type, onView, onEdit }) {
  const isExpired = type === 'expired'
  const headers = isExpired ? [...baseHeaders, 'Follow-up Date', 'Follow-up Time', 'Priority', 'Assigned Salesperson', 'Actions'] : [...baseHeaders, 'Follow-up Time', 'Priority', 'Assigned Salesperson', 'Actions']

  /** Render a single follow-up row with context-appropriate overdue styling. @param {object} row @returns {JSX.Element} */
  function renderRow(row) {
    /** Open the selected lead's details from its clickable name. @returns {void} */
    function handleLeadClick() { onView(row) }
    return <tr key={row.followUpId} data-overdue={isExpired ? 'true' : 'false'} className={`border-t border-slate-100 transition ${isExpired ? 'bg-rose-100/80 hover:bg-rose-100 dark:bg-rose-950/60 dark:hover:bg-rose-950/80' : 'hover:bg-slate-50 dark:hover:bg-slate-800/70'}`}>
      <td className="whitespace-nowrap px-4 py-3.5 font-mono text-xs font-medium text-slate-500">{row.lead.leadId}</td>
      <td className="whitespace-nowrap px-4 py-3.5"><button type="button" onClick={handleLeadClick} className="text-left text-sm font-semibold text-slate-800 hover:text-indigo-700">{row.lead.fullName}</button></td>
      <td className="whitespace-nowrap px-4 py-3.5 text-sm text-slate-600">{row.lead.phone}</td>
      {isExpired && <td className="whitespace-nowrap px-4 py-3.5 text-sm font-medium text-rose-700">{row.followUpDate}</td>}
      <td className={`whitespace-nowrap px-4 py-3.5 text-sm ${isExpired ? 'font-medium text-rose-700' : 'text-slate-600'}`}>{row.followUpTime}</td>
      <td className="whitespace-nowrap px-4 py-3.5"><PriorityBadge priority={row.lead.priority} /></td>
      <td className="whitespace-nowrap px-4 py-3.5 text-sm text-slate-600">{row.user.fullName}</td>
      <td className="whitespace-nowrap px-3 py-2"><TableActions row={row} onView={onView} onEdit={onEdit} /></td>
    </tr>
  }
  /** Render one table column heading. @param {string} header @returns {JSX.Element} */
  function renderHeader(header) {
    return <th key={header} scope="col" className="px-4 py-3 text-[11px] font-semibold uppercase tracking-wide text-slate-500">{header}</th>
  }

  return <section className="mb-6" aria-label={title}>
    <div className="mb-3 flex items-center justify-between"><div><h2 className="text-lg font-semibold text-slate-900">{title}</h2><p className="mt-0.5 text-sm text-slate-500">{isExpired ? 'Overdue and not completed' : 'Scheduled for today'}</p></div><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${isExpired ? 'bg-rose-100 text-rose-700' : 'bg-indigo-50 text-indigo-700'}`}>{rows.length} {rows.length === 1 ? 'item' : 'items'}</span></div>
    <Card className="overflow-hidden">
      {rows.length === 0 ? <div className="px-6 py-12 text-center"><p className="text-sm font-medium text-slate-700">{isExpired ? 'No overdue follow-ups in this date range.' : 'No follow-ups scheduled for today.'}</p><p className="mt-1 text-xs text-slate-500">Try another date range or check back later.</p></div> : <div className="overflow-x-auto"><table className="w-full min-w-[850px] border-collapse text-left"><thead className="bg-slate-50"><tr>{headers.map(renderHeader)}</tr></thead><tbody>{rows.map(renderRow)}</tbody></table></div>}
    </Card>
  </section>
}
