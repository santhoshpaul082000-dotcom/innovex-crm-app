import { useState } from 'react'
import { ArrowDown, ArrowUp, ArrowUpDown, Eye, Pencil, LockKeyhole } from 'lucide-react'
import Badge from '../../../components/common/Badge.jsx'
import Button from '../../../components/common/Button.jsx'
import Card from '../../../components/common/Card.jsx'
import Input from '../../../components/common/Input.jsx'
import PriorityBadge from '../../dashboard/components/PriorityBadge.jsx'
import { filterRegistrationRows, paginateRegistrationRows, sortRegistrationRows } from '../utils/coordinatorData.js'
import { hasOverduePendingFollowup } from '../../../utils/followupUtils.js'

const COLUMNS = [
  { key: 'leadId', label: 'Lead ID' }, { key: 'fullName', label: 'Name' }, { key: 'phone', label: 'Phone' },
  { key: 'leadSource', label: 'Source' }, { key: 'priority', label: 'Priority' }, { key: 'assigned', label: 'Assigned Staff' },
  { key: 'followUpDate', label: 'Follow-up Deadline' }, { key: 'createdDate', label: 'Registration Date' }, { key: 'actions', label: 'Actions' },
]
const SOURCES = ['Inbound', 'Outbound', 'Meta', 'Website', 'Referral']
const PRIORITIES = ['High', 'Medium', 'Low']

/** Render the searchable Registration register with sorting, filters, paging, and lead actions. @param {object} props @returns {JSX.Element} */
export default function RegistrationTable({ rows, followups, now = new Date(), onView, onEdit, onClose }) {
  const [filters, setFilters] = useState({ query: '', source: '', priority: '', assignedUserId: '' })
  const [sort, setSort] = useState({ key: 'createdDate', direction: 'desc' })
  const [page, setPage] = useState(1)
  const filteredRows = filterRegistrationRows(rows, filters)
  const pageData = paginateRegistrationRows(sortRegistrationRows(filteredRows, sort.key, sort.direction), page)
  /** Update a filter and return pagination to its first page. @param {string} key @param {string} value @returns {void} */
  function updateFilter(key, value) { setFilters({ ...filters, [key]: value }); setPage(1) }
  /** Read the search text field. @param {Event} event @returns {void} */
  function handleSearch(event) { updateFilter('query', event.target.value) }
  /** Read the lead source filter. @param {Event} event @returns {void} */
  function handleSource(event) { updateFilter('source', event.target.value) }
  /** Read the priority filter. @param {Event} event @returns {void} */
  function handlePriority(event) { updateFilter('priority', event.target.value) }
  /** Read the staff assignment filter. @param {Event} event @returns {void} */
  function handleAssignee(event) { updateFilter('assignedUserId', event.target.value) }
  /** Set a selected column sort and toggle its direction on repeated selection. @param {string} key @returns {void} */
  function handleSort(key) { const direction = sort.key === key && sort.direction === 'asc' ? 'desc' : 'asc'; setSort({ key, direction }); setPage(1) }
  /** Render a sortable heading and visible direction. @param {object} column @returns {JSX.Element} */
  function renderHeader(column) {
    const icon = sort.key !== column.key ? <ArrowUpDown size={13} /> : sort.direction === 'asc' ? <ArrowUp size={13} /> : <ArrowDown size={13} />
    /** Sort by this column on activation. @returns {void} */
    function sortColumn() { handleSort(column.key) }
    return <th key={column.key} scope="col" aria-sort={sort.key === column.key ? sort.direction === 'asc' ? 'ascending' : 'descending' : 'none'} className="whitespace-nowrap px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wide text-slate-500"><button type="button" onClick={sortColumn} disabled={column.key === 'actions'} className="inline-flex items-center gap-1.5 disabled:cursor-default">{column.label}{column.key !== 'actions' && icon}</button></th>
  }
  /** Render one registration lead and apply overdue style across the complete row. @param {object} row @returns {JSX.Element} */
  function renderRow(row) {
    const overdue = hasOverduePendingFollowup(row.lead, followups, now)
    const rowStyle = overdue ? 'bg-rose-100/80 hover:bg-rose-100 dark:bg-rose-950/60 dark:hover:bg-rose-950/80' : 'hover:bg-slate-50 dark:hover:bg-slate-800/70'
    /** Render one registration cell based on the selected column. @param {object} column @returns {JSX.Element} */
    function renderCell(column) {
      const lead = row.lead
      let content
      if (column.key === 'leadId') content = <span className="font-mono text-xs text-slate-500">{lead.leadId}</span>
      else if (column.key === 'fullName') content = <button type="button" onClick={viewLead} className="text-left text-sm font-semibold text-slate-800 hover:text-indigo-700">{lead.fullName}</button>
      else if (column.key === 'phone') content = <a href={`tel:${lead.phone.replace(/[^+\d]/g, '')}`} className="text-sm text-slate-600">{lead.phone}</a>
      else if (column.key === 'leadSource') content = <span className="text-sm text-slate-600">{lead.leadSource}</span>
      else if (column.key === 'priority') content = <PriorityBadge priority={lead.priority} />
      else if (column.key === 'assigned') content = <span className="text-sm text-slate-600">{row.user.fullName} <span className="text-xs text-slate-400">({row.user.role})</span></span>
      else if (column.key === 'followUpDate') content = <span className={`text-sm ${overdue ? 'font-semibold text-rose-800 dark:text-rose-200' : 'text-slate-600'}`}>{lead.followUpDate || '—'}</span>
      else if (column.key === 'createdDate') content = <span className="text-sm text-slate-600">{lead.createdDate}</span>
      else content = <div className="flex items-center gap-1"><button type="button" onClick={viewLead} aria-label={`View ${lead.fullName}`} className="rounded-lg p-2 text-slate-500 hover:bg-indigo-50 hover:text-indigo-700"><Eye size={16} /></button><button type="button" onClick={editLead} aria-label={`Edit ${lead.fullName}`} className="rounded-lg p-2 text-slate-500 hover:bg-indigo-50 hover:text-indigo-700"><Pencil size={16} /></button><button type="button" onClick={closeLead} aria-label={`Close ${lead.fullName}`} className="inline-flex items-center gap-1 rounded-lg px-2 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 dark:text-rose-200 dark:hover:bg-rose-900/50"><LockKeyhole size={14} />Close</button></div>
      /** Open lead details from its table row. @returns {void} */
      function viewLead() { onView(row) }
      /** Open coordinator lead editor for assignment changes. @returns {void} */
      function editLead() { onEdit(row) }
      /** Request confirmation before closing this registration. @returns {void} */
      function closeLead() { onClose(lead) }
      return <td key={column.key} className="whitespace-nowrap border-t border-slate-200/70 px-4 py-3 dark:border-slate-700">{content}</td>
    }
    return <tr key={row.lead.leadId} data-overdue={overdue ? 'true' : 'false'} className={`transition ${rowStyle}`}>{COLUMNS.map(renderCell)}</tr>
  }
  /** Render a filter choice. @param {string} item @returns {JSX.Element} */
  function renderSource(item) { return <option key={item} value={item}>{item}</option> }
  /** Render a priority choice. @param {string} item @returns {JSX.Element} */
  function renderPriority(item) { return <option key={item} value={item}>{item}</option> }
  /** Render one active assignable staff member. @param {object} user @returns {JSX.Element} */
  function renderUser(user) { return <option key={user.userId} value={user.userId}>{user.fullName}</option> }
  /** Move to the previous page while keeping the page in range. @returns {void} */
  function previousPage() { setPage(Math.max(1, page - 1)) }
  /** Move to the next page while keeping the page in range. @returns {void} */
  function nextPage() { setPage(Math.min(pageData.totalPages, page + 1)) }
  /** Format the displayed range of matching registration records. @returns {string} */
  function rangeLabel() { const start = pageData.totalItems ? (pageData.page - 1) * pageData.pageSize + 1 : 0; return `${start}-${Math.min(pageData.page * pageData.pageSize, pageData.totalItems)} of ${pageData.totalItems}` }
  return <div>
    <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4"><Input aria-label="Search registrations" placeholder="Search name, phone, email, or lead ID..." value={filters.query} onChange={handleSearch} /><select aria-label="Filter by source" value={filters.source} onChange={handleSource} className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-600"><option value="">All sources</option>{SOURCES.map(renderSource)}</select><select aria-label="Filter by priority" value={filters.priority} onChange={handlePriority} className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-600"><option value="">All priorities</option>{PRIORITIES.map(renderPriority)}</select><select aria-label="Filter by assigned staff" value={filters.assignedUserId} onChange={handleAssignee} className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-600"><option value="">All assigned staff</option>{[...new Map(rows.map(selectUser)).values()].map(renderUser)}</select></div>
    <Card className="overflow-hidden">{pageData.totalItems === 0 ? <div className="px-6 py-14 text-center"><Badge>Registration</Badge><p className="mt-3 text-sm font-semibold text-slate-700">No registrations match</p><p className="mt-1 text-sm text-slate-500">Try another search or filter.</p></div> : <div className="overflow-x-auto"><table className="w-full min-w-[1050px] border-collapse text-left"><thead className="bg-slate-50"><tr>{COLUMNS.map(renderHeader)}</tr></thead><tbody>{pageData.rows.map(renderRow)}</tbody></table></div>}<div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-4 py-3"><p className="text-xs text-slate-500">Showing {rangeLabel()}</p><div className="flex gap-2"><Button onClick={previousPage} disabled={pageData.page <= 1}>Previous</Button><Button onClick={nextPage} disabled={pageData.page >= pageData.totalPages}>Next</Button></div></div></Card>
  </div>

  /** Resolve the current row's assigned staff entry. @param {object} row @returns {[string, object]} */
  function selectUser(row) { return [row.user.userId, row.user] }
}
