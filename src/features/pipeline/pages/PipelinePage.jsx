import { useMemo, useState } from 'react'
import { ArrowRight, GripVertical, Search } from 'lucide-react'
import Badge from '../../../components/common/Badge.jsx'
import Card from '../../../components/common/Card.jsx'
import Input from '../../../components/common/Input.jsx'
import PageHeader from '../../../components/common/PageHeader.jsx'
import AllLeadDetailsModal from '../../allLeads/components/AllLeadDetailsModal.jsx'
import { useAllLeadsData } from '../../allLeads/AllLeadsDataContext.jsx'
import { buildLeadTimeline } from '../../allLeads/utils/leadManagement.js'
import { createHistoryEntry, createRoleBasedTransfer, createTransferAssignment, reassignOpenFollowups } from '../../allLeads/utils/leadWorkflows.js'
import { users } from '../../../utils/mockData.js'
import { logError } from '../../../utils/logger.js'
import { createRegistrationClosure, completeFollowupsForClosedLead } from '../../coordinator/utils/coordinatorData.js'
import CloseRegistrationModal from '../../coordinator/components/CloseRegistrationModal.jsx'
import TransferLeadModal from '../../telecaller/components/TransferLeadModal.jsx'
import PriorityBadge from '../../dashboard/components/PriorityBadge.jsx'
import { displayLeadStatus } from '../../../utils/leadStatus.js'
import { filterPipelineLeads, getPipelineMovePlan, groupPipelineLeads, PIPELINE_STAGES } from '../utils/pipelineData.js'

const stageColor = {
  'New Lead': { dot: 'bg-sky-500', badge: 'bg-sky-50 text-sky-700' },
  'Follow-up': { dot: 'bg-amber-500', badge: 'bg-amber-50 text-amber-700' },
  'Walked-in': { dot: 'bg-violet-500', badge: 'bg-violet-50 text-violet-700' },
  Registration: { dot: 'bg-indigo-500', badge: 'bg-indigo-50 text-indigo-700' },
  Closed: { dot: 'bg-emerald-500', badge: 'bg-emerald-50 text-emerald-700' },
}

const sourceTone = {
  Inbound: 'bg-sky-50 text-sky-700',
  Outbound: 'bg-emerald-50 text-emerald-700',
  Meta: 'bg-indigo-50 text-indigo-700',
  Website: 'bg-amber-50 text-amber-700',
  Referral: 'bg-violet-50 text-violet-700',
}

/** Display the shared lead collection as a responsive 5-column Kanban board and persist stage actions in shared session state. @returns {JSX.Element} */
export default function PipelinePage() {
  const { leads, setLeads, followups, setFollowups, comments, assignments, setAssignments, transfers, setTransfers, history, setHistory } = useAllLeadsData()
  const [actorId, setActorId] = useState('U007')
  const [filters, setFilters] = useState({ query: '', priority: '', source: '' })
  const [draggedLeadId, setDraggedLeadId] = useState('')
  const [selectedLeadId, setSelectedLeadId] = useState('')
  const [pendingTransfer, setPendingTransfer] = useState(null)
  const [pendingClose, setPendingClose] = useState(null)
  const [transferError, setTransferError] = useState('')
  const [notice, setNotice] = useState('')
  const [errorMessage, setErrorMessage] = useState('')

  const actor = users.find((user) => user.userId === actorId && user.active) || null
  const filteredLeads = useMemo(() => filterPipelineLeads(leads, filters), [leads, filters])
  const groups = useMemo(() => groupPipelineLeads(filteredLeads), [filteredLeads])
  const selectedLead = leads.find((lead) => lead.leadId === selectedLeadId) || null
  const selectedUser = selectedLead ? users.find((user) => user.userId === selectedLead.assignedSalespersonId) || null : null
  const transferRecipients = pendingTransfer
    ? users.filter((user) => user.active && user.role === pendingTransfer.plan.transferPlan.destinationRole)
    : []

  /** Begin a browser drag operation and attach the lead ID. @param {Event} event @param {object} lead @returns {void} */
  function handleDragStart(event, lead) {
    setDraggedLeadId(lead.leadId)
    event.dataTransfer?.setData('text/plain', lead.leadId)
    if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move'
  }

  /** Clear transient drag state. @returns {void} */
  function handleDragEnd() {
    setDraggedLeadId('')
  }

  /** Allow a card to be dropped onto a stage column. @param {Event} event @returns {void} */
  function handleDragOver(event) {
    event.preventDefault()
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'move'
  }

  /** Handle a card drop onto a target workflow stage. @param {Event} event @param {string} targetStage @returns {void} */
  function handleDrop(event, targetStage) {
    event.preventDefault()
    const leadId = event.dataTransfer?.getData('text/plain') || draggedLeadId
    setDraggedLeadId('')
    if (leadId) handleStageAction(leadId, targetStage)
  }

  /** Validate and apply or confirm a pipeline stage move. @param {string} leadId @param {string} targetStage @returns {void} */
  function handleStageAction(leadId, targetStage) {
    const lead = leads.find((item) => item.leadId === leadId)
    if (!lead || !targetStage) return
    setNotice('')
    setErrorMessage('')
    const plan = getPipelineMovePlan(lead, targetStage, actor, transfers)
    if (!plan.allowed) {
      setErrorMessage(plan.reason)
      return
    }
    if (plan.requiresTransfer) {
      setTransferError('')
      setPendingTransfer({ lead, plan })
      return
    }
    if (plan.requiresClose) {
      setPendingClose(lead)
      return
    }
    applyDirectMove(lead, plan.nextStatus)
  }

  /** Apply a permitted direct stage update in shared session state. @param {object} lead @param {string} nextStatus @returns {void} */
  function applyDirectMove(lead, nextStatus) {
    try {
      const prevStatus = displayLeadStatus(lead.leadStatus)
      setLeads((prev) => prev.map((item) => (item.leadId === lead.leadId ? { ...item, leadStatus: nextStatus } : item)))
      const entry = createHistoryEntry({
        leadId: lead.leadId,
        action: 'Status updated',
        previousValue: prevStatus,
        newValue: nextStatus,
        actorUserId: actor.userId,
        details: `${lead.fullName} moved from ${prevStatus} to ${nextStatus} in Pipeline.`,
      })
      setHistory((prev) => [...prev, entry])
      setNotice(`${lead.fullName} moved to ${nextStatus}.`)
    } catch (error) {
      logError(error, { filename: 'PipelinePage.jsx', functionName: 'applyDirectMove', context: 'Updating pipeline stage' })
      setErrorMessage('The pipeline stage could not be updated.')
    }
  }

  /** Confirm a role-based transfer from the pipeline board. @param {string} toUserId @param {string} notes @returns {void} */
  function handleConfirmTransfer(toUserId, notes) {
    if (!pendingTransfer || !actor) return
    try {
      const { lead, plan } = pendingTransfer
      const recipient = users.find((user) => user.userId === toUserId && user.active)
      if (!recipient) {
        setTransferError('Select an active recipient to complete the transfer.')
        return
      }
      const nextStatus = plan.nextStatus
      const transferRecord = createRoleBasedTransfer({ lead, fromUser: actor, toUser: recipient, nextStatus, notes })
      const assignmentRecord = createTransferAssignment({
        leadId: lead.leadId,
        fromUserId: lead.assignedSalespersonId,
        toUserId: recipient.userId,
        actorUserId: actor.userId,
        nextStatus,
        notes,
      })
      const entry = createHistoryEntry({
        leadId: lead.leadId,
        action: 'Lead transferred',
        previousValue: displayLeadStatus(lead.leadStatus),
        newValue: `${nextStatus} (${recipient.fullName})`,
        actorUserId: actor.userId,
        details: notes || `Transferred to ${recipient.fullName} (${recipient.role}) in Pipeline.`,
      })
      setLeads((prev) => prev.map((item) => (item.leadId === lead.leadId ? { ...item, leadStatus: nextStatus, assignedSalespersonId: recipient.userId } : item)))
      setTransfers((prev) => [...prev, transferRecord])
      setAssignments((prev) => [...prev, assignmentRecord])
      setFollowups((prev) => reassignOpenFollowups(prev, lead.leadId, recipient.userId))
      setHistory((prev) => [...prev, entry])
      setPendingTransfer(null)
      setNotice(`${lead.fullName} transferred to ${recipient.fullName} (${nextStatus}).`)
    } catch (error) {
      logError(error, { filename: 'PipelinePage.jsx', functionName: 'handleConfirmTransfer', context: 'Confirming pipeline transfer' })
      setTransferError('The transfer could not be completed.')
    }
  }

  /** Confirm closing a Registration lead as an active Center Coordinator. @returns {void} */
  function handleConfirmClose() {
    if (!pendingClose || !actor) return
    try {
      const closure = createRegistrationClosure(pendingClose, actor)
      setLeads((prev) => prev.map((item) => (item.leadId === pendingClose.leadId ? closure.updatedLead : item)))
      setFollowups((prev) => completeFollowupsForClosedLead(prev, pendingClose.leadId))
      setHistory((prev) => [...prev, closure.historyEntry])
      setNotice(`${pendingClose.fullName} closed.`)
      setPendingClose(null)
    } catch (error) {
      logError(error, { filename: 'PipelinePage.jsx', functionName: 'handleConfirmClose', context: 'Closing pipeline lead' })
      setErrorMessage('The lead could not be closed.')
    }
  }

  /** Resolve comments with commenter names and role labels for lead details. @returns {Array<object>} */
  function selectedComments() {
    if (!selectedLead) return []
    return comments
      .filter((comment) => comment.leadId === selectedLead.leadId)
      .map((comment) => {
        const author = users.find((user) => user.userId === comment.userId)
        return { ...comment, authorName: author?.fullName || 'Staff', authorRole: author?.role || 'Staff' }
      })
  }

  /** Resolve normalized chronological audit timeline for lead details. @returns {Array<object>} */
  function selectedTimeline() {
    if (!selectedLead) return []
    return buildLeadTimeline({
      lead: selectedLead,
      comments,
      followups,
      assignments,
      transfers,
      history,
      users,
    })
  }

  return (
    <div className="space-y-4">
      <PageHeader title="Pipeline" />

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-slate-500">Move leads through the shared workflow. Stage changes follow staff role permissions.</p>
          <p className="mt-1 text-xs text-slate-400">{filteredLeads.length} of {leads.length} leads</p>
        </div>
        <label className="text-xs font-semibold text-slate-500">
          Acting staff
          <select
            aria-label="Acting staff"
            value={actorId}
            onChange={(e) => setActorId(e.target.value)}
            className="mt-1 block min-w-60 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700"
          >
            {users.filter((user) => user.active).map((user) => (
              <option key={user.userId} value={user.userId}>
                {user.fullName} — {user.role}
              </option>
            ))}
          </select>
        </label>
      </div>

      <Card className="p-4">
        <div className="grid gap-3 md:grid-cols-[minmax(14rem,1fr)_12rem_12rem]">
          <label className="relative">
            <span className="sr-only">Search leads</span>
            <Search size={16} className="absolute left-3 top-3 text-slate-400" />
            <Input
              value={filters.query}
              onChange={(e) => setFilters((prev) => ({ ...prev, query: e.target.value }))}
              placeholder="Search leads by name, phone, or lead ID"
              className="pl-9"
            />
          </label>
          <label className="text-xs font-medium text-slate-500">
            Priority
            <select
              aria-label="Filter by priority"
              value={filters.priority}
              onChange={(e) => setFilters((prev) => ({ ...prev, priority: e.target.value }))}
              className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700"
            >
              <option value="">All priorities</option>
              <option>High</option>
              <option>Medium</option>
              <option>Low</option>
            </select>
          </label>
          <label className="text-xs font-medium text-slate-500">
            Source
            <select
              aria-label="Filter by source"
              value={filters.source}
              onChange={(e) => setFilters((prev) => ({ ...prev, source: e.target.value }))}
              className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700"
            >
              <option value="">All sources</option>
              <option>Inbound</option>
              <option>Outbound</option>
              <option>Meta</option>
              <option>Website</option>
              <option>Referral</option>
            </select>
          </label>
        </div>
      </Card>

      {notice && (
        <div role="status" className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900 shadow-xs dark:border-emerald-700/60 dark:bg-emerald-900/40 dark:text-white">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice('')} aria-label="Dismiss notice" className="rounded-md px-1.5 py-0.5 text-base leading-none opacity-75 transition hover:bg-emerald-200/50 hover:opacity-100 dark:hover:bg-emerald-800/60">×</button>
        </div>
      )}

      {errorMessage && (
        <Card className="p-4">
          <p role="alert" className="text-sm text-rose-700">{errorMessage}</p>
        </Card>
      )}

      <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-2 xl:grid-cols-5" aria-label="Lead pipeline stages">
        {groups.map((group) => {
          const color = stageColor[group.status]
          return (
            <section
              key={group.status}
              onDragOver={handleDragOver}
              onDrop={(event) => handleDrop(event, group.status)}
              aria-label={`${group.status} stage`}
              className="flex flex-col rounded-xl border border-slate-200 bg-slate-50/80 p-3 dark:border-slate-700 dark:bg-slate-900/70"
            >
              <header className="mb-3 flex items-center justify-between border-b border-slate-200 pb-2.5 dark:border-slate-700">
                <div className="flex items-center gap-2">
                  <span className={`size-2.5 rounded-full ${color.dot}`} />
                  <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-100">{group.status}</h2>
                </div>
                <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${color.badge}`}>{group.leads.length}</span>
              </header>

              <div className="pipeline-scrollbar-hidden max-h-[60vh] space-y-2.5 overflow-y-auto pr-0.5">
                {group.leads.length ? (
                  group.leads.map((lead) => (
                    <PipelineLeadCard
                      key={lead.leadId}
                      lead={lead}
                      dragged={draggedLeadId === lead.leadId}
                      actor={actor}
                      transfers={transfers}
                      status={group.status}
                      onDragStart={handleDragStart}
                      onDragEnd={handleDragEnd}
                      onView={() => setSelectedLeadId(lead.leadId)}
                      onMove={handleStageAction}
                    />
                  ))
                ) : (
                  <p className="rounded-lg border border-dashed border-slate-300 px-3 py-6 text-center text-xs text-slate-500 dark:border-slate-700">
                    No leads in this stage
                  </p>
                )}
              </div>
            </section>
          )
        })}
      </div>

      <AllLeadDetailsModal
        key={selectedLead?.leadId || 'pipeline-details'}
        lead={selectedLead}
        user={selectedUser}
        comments={selectedComments()}
        timeline={selectedTimeline()}
        permissions={{ addComment: false, canEdit: false }}
        onClose={() => setSelectedLeadId('')}
        onEdit={() => setSelectedLeadId('')}
        onAddComment={() => ({ valid: false, error: 'Comments are managed in the lead workflow pages.' })}
      />
      <TransferLeadModal
        key={pendingTransfer?.lead.leadId || 'pipeline-transfer'}
        lead={pendingTransfer?.lead || null}
        recipients={transferRecipients}
        destinationRole={pendingTransfer?.plan.transferPlan.destinationRole}
        nextStatus={pendingTransfer?.plan.nextStatus}
        error={transferError}
        onClose={() => { setPendingTransfer(null); setTransferError('') }}
        onConfirm={handleConfirmTransfer}
      />
      <CloseRegistrationModal
        lead={pendingClose}
        onClose={() => setPendingClose(null)}
        onConfirm={handleConfirmClose}
      />
    </div>
  )
}

/** Display a single draggable lead card with accessible stage movement controls. @param {object} props @returns {JSX.Element} */
function PipelineLeadCard({ lead, dragged, actor, transfers, status, onDragStart, onDragEnd, onView, onMove }) {
  const [targetStage, setTargetStage] = useState('')
  const availableStages = PIPELINE_STAGES.filter((stage) => stage !== status && Boolean(getPipelineMovePlan(lead, stage, actor, transfers)?.allowed))

  return (
    <article
      draggable
      onDragStart={(event) => onDragStart(event, lead)}
      onDragEnd={onDragEnd}
      className={`rounded-xl border border-slate-200 bg-white p-3 shadow-xs transition dark:border-slate-700 dark:bg-slate-800/80 ${dragged ? 'opacity-50 ring-2 ring-indigo-400' : 'hover:border-indigo-300'}`}
    >
      <div className="flex items-start justify-between gap-2">
        <button type="button" onClick={onView} className="text-left">
          <p className="font-mono text-[11px] text-slate-400">{lead.leadId}</p>
          <h3 className="mt-0.5 text-sm font-semibold text-slate-900 hover:text-indigo-600 dark:text-slate-100">{lead.fullName}</h3>
        </button>
        <GripVertical size={15} className="mt-0.5 shrink-0 cursor-grab text-slate-400" aria-hidden="true" />
      </div>

      <p className="mt-1 text-xs text-slate-500">{lead.phone}</p>

      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
        <PriorityBadge priority={lead.priority} />
        <Badge className={sourceTone[lead.leadSource] || 'bg-slate-100 text-slate-700'}>{lead.leadSource}</Badge>
      </div>

      <p className="mt-2 truncate text-xs text-slate-600 dark:text-slate-300">{lead.interestedProgram}</p>

      <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5 dark:border-slate-700">
        <span className="text-[11px] font-medium text-slate-400">{status}</span>
        <div className="flex items-center gap-1">
          <select
            aria-label={`Move ${lead.fullName} from ${status} to another stage`}
            value={targetStage}
            onChange={(e) => {
              const next = e.target.value
              setTargetStage('')
              if (next) onMove(lead.leadId, next)
            }}
            disabled={availableStages.length === 0}
            className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs text-slate-700 disabled:opacity-50 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200"
          >
            <option value="">Move to...</option>
            {availableStages.map((stage) => (
              <option key={stage} value={stage}>{stage}</option>
            ))}
          </select>
          <ArrowRight size={13} className="text-slate-400" aria-hidden="true" />
        </div>
      </div>
    </article>
  )
}
