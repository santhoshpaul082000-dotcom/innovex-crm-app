import { useState } from 'react'
import { ArrowDown, ArrowUp, ArrowUpDown, ArrowRightLeft, Eye, MessageSquare, Pencil, Trash2 } from 'lucide-react'
import Badge from '../../../components/common/Badge.jsx'
import Button from '../../../components/common/Button.jsx'
import Card from '../../../components/common/Card.jsx'
import Input from '../../../components/common/Input.jsx'
import PriorityBadge from '../../dashboard/components/PriorityBadge.jsx'
import { canTransferLead, filterTelecallerRows, paginateRows, sortTelecallerRows } from '../utils/telecallerData.js'
import { hasOverduePendingFollowup } from '../../../utils/followupUtils.js'

const PRIORITY_OPTIONS = ['High', 'Medium', 'Low']
const SOURCE_OPTIONS = ['Inbound', 'Outbound', 'Meta', 'Website', 'Referral']
const LEAD_STATUS_OPTIONS = ['New / Initial', 'Follow-up', 'Walked-in', 'Registration', 'Closed']
const FOLLOWUP_STATUS_OPTIONS = ['Pending', 'Completed', 'Expired']
const INBOUND_COLUMNS = [
  { key: 'leadId', label: 'Lead ID' }, { key: 'fullName', label: 'Name' }, { key: 'phone', label: 'Phone' },
  { key: 'leadSource', label: 'Source' }, { key: 'status', label: 'Status' }, { key: 'priority', label: 'Priority' },
  { key: 'assignedSalesperson', label: 'Assigned Salesperson' }, { key: 'createdDate', label: 'Created Date' },
  { key: 'actions', label: 'Actions' }, { key: 'transfer', label: 'Transfer' },
]
const OUTBOUND_COLUMNS = INBOUND_COLUMNS
const ALL_LEAD_COLUMNS = [
  { key: 'leadId', label: 'Lead ID' }, { key: 'fullName', label: 'Name' }, { key: 'phone', label: 'Phone' },
  { key: 'email', label: 'Email' }, { key: 'leadSource', label: 'Source' }, { key: 'status', label: 'Status' },
  { key: 'priority', label: 'Priority' }, { key: 'assignedSalesperson', label: 'Assigned Salesperson' },
  { key: 'createdDate', label: 'Created Date' }, { key: 'followUpDate', label: 'Follow-up Date' },
  { key: 'actions', label: 'Actions' }, { key: 'transfer', label: 'Transfer' },
]
const COUNSELLOR_COLUMNS = [
  { key: 'leadId', label: 'Lead ID' }, { key: 'fullName', label: 'Name' }, { key: 'phone', label: 'Phone' },
  { key: 'interestedProgram', label: 'Interested Course' }, { key: 'priority', label: 'Priority' },
  { key: 'assignedSalesperson', label: 'Assigned Counsellor' }, { key: 'walkedInDate', label: 'Walked-in Date' },
  { key: 'actions', label: 'Actions' }, { key: 'transfer', label: 'Transfer' },
]
const FOLLOWUP_COLUMNS = [
  { key: 'leadId', label: 'Lead ID' }, { key: 'fullName', label: 'Name' }, { key: 'phone', label: 'Phone' },
  { key: 'followUpDate', label: 'Follow-up Date' }, { key: 'followUpTime', label: 'Follow-up Time' },
  { key: 'priority', label: 'Priority' }, { key: 'assignedSalesperson', label: 'Assigned Salesperson' },
  { key: 'status', label: 'Status' }, { key: 'actions', label: 'Actions' }, { key: 'transfer', label: 'Transfer' },
]

/** Render the workflow state with a readable color and text label. @param {{status: string}} props @returns {JSX.Element} */
function StatusBadge({ status }) {
  const styles = {
    Pending: 'bg-amber-50 text-amber-700', Completed: 'bg-emerald-50 text-emerald-700', Expired: 'bg-rose-50 text-rose-700',
    'Walked-in': 'bg-violet-50 text-violet-700', Registration: 'bg-indigo-50 text-indigo-700', Closed: 'bg-slate-100 text-slate-600',
  }
  return <Badge className={styles[status] || 'bg-blue-50 text-blue-700'}>{status}</Badge>
}

/** Render view/edit/delete lead actions with accessible row-specific labels. @param {{row: object, onView: Function, onEdit: Function, onDelete: Function}} props @returns {JSX.Element} */
function LeadActions({ row, onView, onEdit, onDelete, onComment, permissions = {} }) {
  /** Open the selected lead details dialog. @returns {void} */
  function handleView() { onView(row) }
  /** Open the selected lead editor. @returns {void} */
  function handleEdit() { onEdit(row) }
  /** Open the delete confirmation for the selected lead. @returns {void} */
  function handleDelete() { onDelete(row) }
  /** Open the selected lead's comment timeline and entry form. @returns {void} */
  function handleComment() { onComment(row) }
  return <div className="flex items-center gap-1 whitespace-nowrap">
    <button type="button" onClick={handleView} aria-label={`View ${row.lead.fullName}`} className="rounded-lg p-2 text-slate-500 hover:bg-indigo-50 hover:text-indigo-700"><Eye size={16} /></button>
    <button type="button" onClick={handleEdit} disabled={permissions.canEdit === false} aria-label={`Edit ${row.lead.fullName}`} className="rounded-lg p-2 text-slate-500 hover:bg-indigo-50 hover:text-indigo-700 disabled:cursor-not-allowed disabled:opacity-40"><Pencil size={16} /></button>
    {permissions.canComment && <button type="button" onClick={handleComment} aria-label={`Add comment to ${row.lead.fullName}`} className="rounded-lg p-2 text-slate-500 hover:bg-indigo-50 hover:text-indigo-700"><MessageSquare size={16} /></button>}
    {!permissions.hideDelete && <button type="button" onClick={handleDelete} disabled={permissions.canDelete === false} aria-label={`Delete ${row.lead.fullName}`} className="rounded-lg p-2 text-slate-500 hover:bg-rose-50 hover:text-rose-700 disabled:cursor-not-allowed disabled:opacity-40"><Trash2 size={16} /></button>}
  </div>
}

/** Render separate transfer-column actions and disable already transferred/ineligible leads. @param {{lead: object, transferHistory: Array, onTransfer: Function}} props @returns {JSX.Element} */
function TransferAction({ lead, transferHistory, onTransfer, canTransfer = true, isEligible }) {
  const transferred = !isEligible && transferHistory.some(isLeadTransferred)
  /** Find an audit record for this lead. @param {object} entry @returns {boolean} */
  function isLeadTransferred(entry) { return entry.leadId === lead.leadId }
  /** Open confirmation for a transfer-eligible lead. @returns {void} */
  function handleTransfer() { onTransfer(lead) }
  const eligible = isEligible ? isEligible(lead) : canTransferLead(lead, transferHistory)
  const enabled = canTransfer && eligible
  const title = transferred ? 'This lead has already been transferred.' : enabled ? 'Transfer to the next workflow role' : 'This lead is not eligible for transfer by the acting user.'
  return <button type="button" disabled={!enabled} title={title} onClick={handleTransfer} className="inline-flex items-center gap-1 rounded-lg px-2.5 py-2 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-50 disabled:cursor-not-allowed disabled:text-slate-400"><ArrowRightLeft size={14} />{transferred ? 'Transferred' : 'Transfer'}</button>
}

/** Render filtered, sortable, paginated telecaller leads in the shared responsive data table. @param {{mode: string, rows: Array, users: Array, transferHistory: Array, onView: Function, onEdit: Function, onDelete: Function, onTransfer: Function}} props @returns {JSX.Element} */
export default function LeadTable({ mode, rows, users, transferHistory, onView, onEdit, onDelete, onTransfer, onComment, permissions = {}, isTransferEligible, pendingFollowups = [] }) {
  const [filters, setFilters] = useState({ query: '', status: '', priority: '', source: '', assignedUserId: '' })
  const [sort, setSort] = useState({ key: mode === 'follow-up' ? 'followUpDate' : 'leadId', direction: 'asc' })
  const [page, setPage] = useState(1)
  const columns = mode === 'follow-up' ? FOLLOWUP_COLUMNS : mode === 'all' ? ALL_LEAD_COLUMNS : mode === 'counsellor' ? COUNSELLOR_COLUMNS : mode === 'outbound' ? OUTBOUND_COLUMNS : INBOUND_COLUMNS
  const statusOptions = mode === 'follow-up' ? FOLLOWUP_STATUS_OPTIONS : LEAD_STATUS_OPTIONS
  const filtered = filterTelecallerRows(rows, filters)
  const sorted = sortTelecallerRows(filtered, sort.key, sort.direction)
  const pageData = paginateRows(sorted, page, 8)

  /** Update one filter field and restart pagination from the first result page. @param {string} key @param {string} value @returns {void} */
  function updateFilter(key, value) {
    setFilters({ ...filters, [key]: value })
    setPage(1)
  }
  /** Read the search field value. @param {Event} event @returns {void} */
  function handleSearchChange(event) { updateFilter('query', event.target.value) }
  /** Read the status filter value. @param {Event} event @returns {void} */
  function handleStatusChange(event) { updateFilter('status', event.target.value) }
  /** Read the priority filter value. @param {Event} event @returns {void} */
  function handlePriorityChange(event) { updateFilter('priority', event.target.value) }
  /** Read the source filter value. @param {Event} event @returns {void} */
  function handleSourceChange(event) { updateFilter('source', event.target.value) }
  /** Read the salesperson filter value. @param {Event} event @returns {void} */
  function handleAssigneeChange(event) { updateFilter('assignedUserId', event.target.value) }
  /** Toggle sort direction for one field or select it in ascending order. @param {string} key @returns {void} */
  function handleSort(key) {
    if (key === 'actions' || key === 'transfer') return
    const direction = sort.key === key && sort.direction === 'asc' ? 'desc' : 'asc'
    setSort({ key, direction })
    setPage(1)
  }
  /** Move to the previous result page. @returns {void} */
  function handlePreviousPage() { setPage(Math.max(1, page - 1)) }
  /** Move to the next result page. @returns {void} */
  function handleNextPage() { setPage(Math.min(pageData.totalPages, page + 1)) }
  /** Render a sortable table heading and its current sort direction. @param {object} column @returns {JSX.Element} */
  function renderHeader(column) {
    const sortable = column.key !== 'actions' && column.key !== 'transfer'
    const icon = sort.key !== column.key ? <ArrowUpDown size={13} /> : sort.direction === 'asc' ? <ArrowUp size={13} /> : <ArrowDown size={13} />
    /** Sort the rows by this heading. @returns {void} */
    function toggleSort() { handleSort(column.key) }
    return <th key={column.key} scope="col" aria-sort={sort.key === column.key ? (sort.direction === 'asc' ? 'ascending' : 'descending') : 'none'} className="whitespace-nowrap px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wide text-slate-500"><button type="button" onClick={toggleSort} disabled={!sortable} className="inline-flex items-center gap-1.5 disabled:cursor-default">{column.label}{sortable && icon}</button></th>
  }
  /** Render one cell according to the selected telecaller table's columns. @param {object} row @param {object} column @returns {JSX.Element} */
  function renderCell(row, column) {
    const key = column.key
    let content
    if (key === 'leadId') content = <span className="font-mono text-xs text-slate-500">{row.lead.leadId}</span>
    else if (key === 'fullName') content = <button type="button" onClick={openLead} className="text-left text-sm font-semibold text-slate-800 hover:text-indigo-700">{row.lead.fullName}</button>
    else if (key === 'phone') content = <span className="whitespace-nowrap text-sm text-slate-600">{row.lead.phone}</span>
    else if (key === 'email') content = <span className="text-sm text-slate-600">{row.lead.email || '—'}</span>
    else if (key === 'interestedProgram') content = <span className="text-sm text-slate-600">{row.lead.interestedProgram || '—'}</span>
    else if (key === 'walkedInDate') content = <span className="whitespace-nowrap text-sm text-slate-600">{row.lead.walkedInDate || '—'}</span>
    else if (key === 'leadSource') content = <span className="text-sm text-slate-600">{row.lead.leadSource}</span>
    else if (key === 'status') content = <StatusBadge status={row.status} />
    else if (key === 'priority') content = <PriorityBadge priority={row.lead.priority} />
    else if (key === 'assignedSalesperson') content = <span className="whitespace-nowrap text-sm text-slate-600">{row.user.fullName}</span>
    else if (key === 'createdDate') content = <span className="whitespace-nowrap text-sm text-slate-500">{row.lead.createdDate}</span>
    else if (key === 'followUpDate' || key === 'followUpTime') content = <span className="whitespace-nowrap text-sm text-slate-600">{(row.followup ? row.followup[key] : row.lead[key]) || '—'}</span>
    else if (key === 'actions') content = <LeadActions row={row} onView={onView} onEdit={onEdit} onDelete={onDelete} onComment={onComment} permissions={permissions} />
    else content = <TransferAction lead={row.lead} transferHistory={transferHistory} onTransfer={onTransfer} canTransfer={permissions.canTransfer !== false} isEligible={isTransferEligible} />
    /** Open details from the lead-name cell. @returns {void} */
    function openLead() { onView(row) }
    return <td key={key} className="whitespace-nowrap border-t border-slate-100 px-4 py-3">{content}</td>
  }
  /** Render one visible lead row with its unique lead or follow-up key. @param {object} row @returns {JSX.Element} */
  function renderRow(row) {
    const key = row.followup?.followUpId || row.lead.leadId
    const overdue = hasOverduePendingFollowup(row.lead, row.followup ? [row.followup] : pendingFollowups)
    /** Render all cells for the active table layout. @param {object} column @returns {JSX.Element} */
    function renderRowCell(column) { return renderCell(row, column) }
    return <tr key={key} data-overdue={overdue ? 'true' : 'false'} className={`transition ${overdue ? 'bg-rose-100/80 hover:bg-rose-100 dark:bg-rose-950/60 dark:hover:bg-rose-950/80' : 'hover:bg-slate-50 dark:hover:bg-slate-800/70'}`}>{columns.map(renderRowCell)}</tr>
  }
  /** Render one option for a selectable filter. @param {string} option @returns {JSX.Element} */
  function renderStatusOption(option) { return <option key={option} value={option}>{option}</option> }
  /** Render one priority filter option. @param {string} option @returns {JSX.Element} */
  function renderPriorityOption(option) { return <option key={option} value={option}>{option}</option> }
  /** Render one source filter option. @param {string} option @returns {JSX.Element} */
  function renderSourceOption(option) { return <option key={option} value={option}>{option}</option> }
  /** Render one staff member in the assignment filter. @param {object} user @returns {JSX.Element} */
  function renderUserOption(user) { return <option key={user.userId} value={user.userId}>{user.fullName}</option> }
  /** Format the visible pagination range for the current page. @returns {string} */
  function getPaginationLabel() {
    const start = pageData.totalItems ? (pageData.page - 1) * pageData.pageSize + 1 : 0
    const end = Math.min(pageData.page * pageData.pageSize, pageData.totalItems)
    return `${start}-${end} of ${pageData.totalItems}`
  }

  return <div>
    <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
      <Input aria-label={mode === 'all' ? 'Search all leads' : 'Search telecaller leads'} placeholder={mode === 'all' ? 'Search name, phone, email, or lead ID...' : 'Search name, phone, or lead ID...'} value={filters.query} onChange={handleSearchChange} className="lg:col-span-2" />
      <select aria-label="Filter by status" value={filters.status} onChange={handleStatusChange} className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-600"><option value="">All statuses</option>{statusOptions.map(renderStatusOption)}</select>
      <select aria-label="Filter by priority" value={filters.priority} onChange={handlePriorityChange} className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-600"><option value="">All priorities</option>{PRIORITY_OPTIONS.map(renderPriorityOption)}</select>
      <select aria-label="Filter by source" value={filters.source} onChange={handleSourceChange} className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-600"><option value="">All sources</option>{SOURCE_OPTIONS.map(renderSourceOption)}</select>
      <select aria-label="Filter by salesperson" value={filters.assignedUserId} onChange={handleAssigneeChange} className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-600 sm:col-span-2 lg:col-span-1"><option value="">All salespeople</option>{users.map(renderUserOption)}</select>
    </div>
    <Card className="overflow-hidden">
      {pageData.totalItems === 0 ? <div className="px-6 py-14 text-center"><p className="text-sm font-semibold text-slate-700">No matching leads</p><p className="mt-1 text-sm text-slate-500">Adjust the search or filters to see more records.</p></div> : <div className="overflow-x-auto"><table className="w-full min-w-[1180px] border-collapse text-left"><thead className="bg-slate-50"><tr>{columns.map(renderHeader)}</tr></thead><tbody>{pageData.rows.map(renderRow)}</tbody></table></div>}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-4 py-3"><p className="text-xs text-slate-500">Showing {getPaginationLabel()}</p><div className="flex gap-2"><Button onClick={handlePreviousPage} disabled={pageData.page <= 1}>Previous</Button><Button onClick={handleNextPage} disabled={pageData.page >= pageData.totalPages}>Next</Button></div></div>
    </Card>
  </div>
}
