import { useEffect, useState } from 'react'
import { SlidersHorizontal, Sparkles } from 'lucide-react'
import Button from '../components/common/Button.jsx'
import Card from '../components/common/Card.jsx'
import AiAnalyzeModal from '../components/common/AiAnalyzeModal.jsx'
import { logError } from '../utils/logger.js'
import { dashboard, followups, leads, users } from '../utils/mockData.js'
import CallActivityChart from '../features/dashboard/components/CallActivityChart.jsx'
import DashboardHeader from '../features/dashboard/components/DashboardHeader.jsx'
import DashboardSkeleton from '../features/dashboard/components/DashboardSkeleton.jsx'
import DateRangeFilter from '../features/dashboard/components/DateRangeFilter.jsx'
import EditFollowupModal from '../features/dashboard/components/EditFollowupModal.jsx'
import FollowupTable from '../features/dashboard/components/FollowupTable.jsx'
import LeadConversionFunnel from '../features/dashboard/components/LeadConversionFunnel.jsx'
import LeadDetailsModal from '../features/dashboard/components/LeadDetailsModal.jsx'
import { filterCallActivity, formatLocalDate, getDashboardFollowups, getDefaultDateRange, getLeadFunnel, isDateInRange } from '../features/dashboard/utils/dashboardData.js'

/** Prepare date-filtered dashboard values and report invalid mock data through the shared logger. @param {{range: object, today: string, edits: object}} options @returns {object} */
function buildDashboardModel({ range, today, edits }) {
  try {
    if (!Array.isArray(leads) || !Array.isArray(users) || !Array.isArray(followups) || !Array.isArray(dashboard.callActivity) || !Array.isArray(dashboard.leadConversionFunnel)) {
      throw new TypeError('Dashboard data is missing or has an unexpected format.')
    }
    const editedFollowups = []
    for (const record of followups) editedFollowups.push({ ...record, ...(edits[record.followUpId] || {}) })
    const followupGroups = getDashboardFollowups(editedFollowups, leads, users, today, range)
    const selectedLeads = []
    for (const lead of leads) if (isDateInRange(lead.createdDate, range)) selectedLeads.push(lead)
    return {
      ...followupGroups,
      callActivity: filterCallActivity(dashboard.callActivity, range),
      funnel: getLeadFunnel(selectedLeads, leads, dashboard.leadConversionFunnel),
      error: null,
    }
  } catch (error) {
    logError(error, { filename: 'DashboardPage.jsx', functionName: 'buildDashboardModel', context: 'Preparing dashboard mock data' })
    return { today: [], expired: [], all: [], callActivity: [], funnel: [], error: 'Dashboard information could not be prepared. Please refresh and try again.' }
  }
}

/** Render the CRM dashboard using Phase 3 mock JSON and local-only follow-up edits. @returns {JSX.Element} */
export default function DashboardPage() {
  /** Initialize the current day using the browser's local calendar. @returns {string} */
  function initializeToday() { return formatLocalDate(new Date()) }
  /** Initialize the reporting period from this month's start through today. @returns {{from: string, to: string}} */
  function initializeRange() { return getDefaultDateRange() }
  const [today] = useState(initializeToday)
  const [range, setRange] = useState(initializeRange)
  const [followupEdits, setFollowupEdits] = useState({})
  const [selectedRow, setSelectedRow] = useState(null)
  const [editingRow, setEditingRow] = useState(null)
  const [showFilters, setShowFilters] = useState(false)
  const [aiOpen, setAiOpen] = useState(false)
  const [isLoading, setIsLoading] = useState(true)

  const model = buildDashboardModel({ range, today, edits: followupEdits })

  /** End the short loading state after imported local data is ready for the first paint. @returns {void} */
  function completePreparation() { setIsLoading(false) }
  /** Schedule dashboard preparation feedback and cancel the timer if the page unmounts. @returns {Function} */
  function prepareImportedData() {
    const timeout = window.setTimeout(completePreparation, 120)
    /** Cancel the pending loading-state timer on unmount. @returns {void} */
    function cancelPreparation() { window.clearTimeout(timeout) }
    return cancelPreparation
  }
  useEffect(prepareImportedData, [])

  /** Apply a previously validated date range to every date-aware dashboard section. @param {{from: string, to: string}} nextRange @returns {void} */
  function handleApplyRange(nextRange) { setRange({ ...nextRange }) }
  /** Restore the current-month reporting period passed by the date filter. @param {{from: string, to: string}} nextRange @returns {void} */
  function handleResetRange(nextRange) { setRange({ ...nextRange }) }
  /** Open lead details for a selected follow-up row. @param {object} row @returns {void} */
  function handleViewLead(row) { setSelectedRow(row) }
  /** Open the editable follow-up dialog for a selected row. @param {object} row @returns {void} */
  function handleEditFollowup(row) { setEditingRow(row) }
  /** Save follow-up changes in React state without mutating imported JSON data. @param {object} row @param {object} draft @returns {void} */
  function handleSaveFollowup(row, draft) {
    setFollowupEdits({ ...followupEdits, [row.followUpId]: { ...draft } })
    setEditingRow(null)
  }
  /** Close the lead details dialog. @returns {void} */
  function closeLeadDetails() { setSelectedRow(null) }
  /** Close the follow-up editing dialog without applying changes. @returns {void} */
  function closeFollowupEditor() { setEditingRow(null) }
  /** Keep only follow-up history rows associated with the selected lead. @param {object} row @returns {Array} */
  function selectedLeadFollowups(row) {
    const history = []
    for (const item of model.all) if (item.leadId === row.lead.leadId) history.push(item)
    return history
  }

  return <div className="rounded-2xl border border-slate-200 p-3 shadow-sm dark:border-slate-700 sm:p-5">
    <div className="flex flex-wrap items-center justify-between gap-4">
      <DashboardHeader className="mb-0" />
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" onClick={() => setShowFilters((prev) => !prev)}>
          <SlidersHorizontal size={15} />
          {showFilters ? 'Hide Filters' : 'Show Filters'}
        </Button>
        <Button type="button" variant="primary" onClick={() => setAiOpen(true)}>
          <Sparkles size={15} />
          AI Analyze
        </Button>
      </div>
    </div>
    {showFilters && <div className="mt-4"><DateRangeFilter className="mb-0" value={range} onApply={handleApplyRange} onReset={handleResetRange} /></div>}
    {isLoading ? <div className="mt-5"><DashboardSkeleton /></div> : model.error ? <div className="mt-5"><Card className="p-8"><div role="alert" className="text-center"><h2 className="font-semibold text-slate-900">Dashboard unavailable</h2><p className="mt-2 text-sm text-slate-600">{model.error}</p></div></Card></div> : <div className="mt-5 space-y-5">
      <div className="grid gap-4 2xl:grid-cols-2">
        <FollowupTable className="mb-0 min-w-0" title="Today's Follow-ups" type="today" rows={model.today.slice(0, 3)} onView={handleViewLead} onEdit={handleEditFollowup} />
        <FollowupTable className="mb-0 min-w-0" title="Expired Follow-ups" type="expired" rows={model.expired.slice(0, 3)} onView={handleViewLead} onEdit={handleEditFollowup} />
      </div>
      <div className="grid gap-4 2xl:grid-cols-2">
        <CallActivityChart className="mb-0 min-w-0 overflow-hidden" activity={model.callActivity} />
        <LeadConversionFunnel className="mb-0 min-w-0 overflow-hidden" stages={model.funnel} />
      </div>
    </div>}
    <LeadDetailsModal lead={selectedRow?.lead || null} user={selectedRow?.user || null} followups={selectedRow ? selectedLeadFollowups(selectedRow) : []} onClose={closeLeadDetails} />
    <EditFollowupModal key={editingRow?.followUpId || 'closed'} row={editingRow} users={users} onClose={closeFollowupEditor} onSave={handleSaveFollowup} />
    <AiAnalyzeModal open={aiOpen} onClose={() => setAiOpen(false)} />
  </div>
}
