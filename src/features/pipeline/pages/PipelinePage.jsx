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

/** Display the shared lead collection as a searchable Kanban and persist stage actions in shared session state. @returns {JSX.Element} */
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
  const actor = users.find(findActor) || null
  const filteredLeads = useMemo(filterLeads, [leads, filters])
  const groups = useMemo(createGroups, [filteredLeads])
  const selectedLead = leads.find(findSelectedLead) || null
  const selectedUser = selectedLead ? users.find(findSelectedUser) || null : null
  const transferRecipients = pendingTransfer ? users.filter(findTransferRecipient) : []

  /** Resolve the selectable active mock staff actor. @param {object} user @returns {boolean} */
  function findActor(user) { return user.userId === actorId && user.active }
  /** Filter lead data for current search controls. @returns {Array<object>} */
  function filterLeads() { return filterPipelineLeads(leads, filters) }
  /** Group filtered lead records into the fixed workflow columns. @returns {Array<object>} */
  function createGroups() { return groupPipelineLeads(filteredLeads) }
  /** Resolve the currently selected details record. @param {object} lead @returns {boolean} */
  function findSelectedLead(lead) { return lead.leadId === selectedLeadId }
  /** Resolve the selected lead's assigned staff record for details. @param {object} user @returns {boolean} */
  function findSelectedUser(user) { return user.userId === selectedLead?.assignedSalespersonId }
  /** Resolve eligible active receiving staff for the pending role handoff. @param {object} user @returns {boolean} */
  function findTransferRecipient(user) { return user.active && user.role === pendingTransfer?.plan?.transferPlan?.destinationRole }
  /** Begin a browser drag operation and attach the lead ID for compatible drag managers. @param {Event} event @param {object} lead @returns {void} */
  function handleDragStart(event, lead) {
    setDraggedLeadId(lead.leadId)
    event.dataTransfer?.setData('text/plain', lead.leadId)
    if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move'
  }
  /** Clear transient drag state when a card is dropped or the drag is cancelled. @returns {void} */
  function handleDragEnd() { setDraggedLeadId('') }
  /** Allow a card to be dropped onto its target workflow column. @param {Event} event @returns {void} */
  function handleDragOver(event) { event.preventDefault(); if (event.dataTransfer) event.dataTransfer.dropEffect = 'move' }
  /** Resolve the dragged lead and route the requested stage change through role and workflow rules. @param {Event} event @param {string} nextStatus @returns {void} */
  function handleDrop(event, nextStatus) {
    event.preventDefault()
    const leadId = event.dataTransfer?.getData('text/plain') || draggedLeadId
    setDraggedLeadId('')
    const lead = leads.find(matchLeadId)
    if (lead) requestMove(lead, nextStatus)

    /** Find a dragged lead by its stable ID. @param {object} candidate @returns {boolean} */
    function matchLeadId(candidate) { return candidate.leadId === leadId }
  }
  /** Apply a permitted simple stage move or open the matching transfer/closure confirmation flow. @param {object} lead @param {string} nextStatus @returns {void} */
  function requestMove(lead, nextStatus) {
    const plan = getPipelineMovePlan({ lead, nextStatus, actor, users, transfers })
    if (!plan) { setErrorMessage(`You cannot move ${lead.leadId} from ${displayLeadStatus(lead.leadStatus)} to ${nextStatus} with the selected role.`); return }
    setErrorMessage(''); setNotice('')
    if (plan.kind === 'status') { saveStatusMove(lead, plan); return }
    if (plan.kind === 'transfer') { setPendingTransfer({ lead, plan }); setTransferError(''); return }
    if (plan.kind === 'close') setPendingClose(lead)
  }
  /** Persist a role-authorized New Lead/Follow-up status change and append its audit history entry. @param {object} lead @param {object} plan @returns {void} */
  function saveStatusMove(lead, plan) {
    try {
      const currentLead = leads.find(matchCurrentLead)
      if (!currentLead || !getPipelineMovePlan({ lead: currentLead, nextStatus: plan.nextStatus, actor, users, transfers })) throw new Error('This lead has changed or the selected role cannot make this status update.')
      const entry = createHistoryEntry({ history, leadId: lead.leadId, actionType: 'status-change', previousValue: currentLead.leadStatus, newValue: plan.nextStatus, performedByUserId: actor.userId, details: 'Lead moved from the Pipeline board.' })
      setLeads(replaceLead(currentLead.leadId, { ...currentLead, leadStatus: plan.nextStatus }))
      setHistory([...history, entry]); setNotice(`${lead.fullName} moved to ${plan.nextStatus}.`); setErrorMessage('')
    } catch (error) {
      logError(error, { filename: 'PipelinePage.jsx', functionName: 'saveStatusMove', context: 'Moving lead between Pipeline stages' })
      setErrorMessage(error instanceof Error ? error.message : 'The lead could not be moved.')
    }
    /** Locate the current lead data again before applying this status update. @param {object} candidate @returns {boolean} */
    function matchCurrentLead(candidate) { return candidate.leadId === lead.leadId }
  }
  /** Complete a role-validated transfer and synchronize assignments, open reminders, and audit state. @param {string} destinationUserId @returns {void} */
  function handleConfirmTransfer(destinationUserId) {
    try {
      const currentLead = leads.find(matchCurrentLead)
      if (!pendingTransfer || !currentLead || !actor) throw new Error('Select an eligible lead before moving it.')
      const recipient = users.find(matchRecipient)
      const result = createRoleBasedTransfer({ lead: currentLead, actor, destinationUser: recipient, users, transfers, plan: pendingTransfer.plan.transferPlan })
      const assignment = createTransferAssignment({ lead: currentLead, actor, recipient, users, assignments })
      const entry = createHistoryEntry({ history, leadId: currentLead.leadId, actionType: 'transfer', previousValue: currentLead.leadStatus, newValue: result.lead.leadStatus, performedByUserId: actor.userId, details: `Pipeline handoff to ${recipient.role} (${recipient.fullName}).` })
      setLeads(replaceLead(currentLead.leadId, result.lead)); setFollowups(reassignOpenFollowups(followups, currentLead.leadId, recipient.userId))
      setAssignments([...assignments, assignment]); setTransfers([...transfers, result.transfer]); setHistory([...history, entry])
      setPendingTransfer(null); setTransferError(''); setNotice(`${currentLead.fullName} moved to ${result.lead.leadStatus}.`); setErrorMessage('')
    } catch (error) {
      logError(error, { filename: 'PipelinePage.jsx', functionName: 'handleConfirmTransfer', context: 'Transferring a Pipeline lead to the next role' })
      setTransferError(error instanceof Error ? error.message : 'The transfer could not be completed.')
    }
    /** Find a current record by its stable lead identifier. @param {object} lead @returns {boolean} */
    function matchCurrentLead(lead) { return lead.leadId === pendingTransfer?.lead.leadId }
    /** Match the selected active recipient. @param {object} user @returns {boolean} */
    function matchRecipient(user) { return user.userId === destinationUserId }
  }
  /** Close a Registration lead after the existing Center Coordinator authorization check and confirmation. @param {object} lead @returns {void} */
  function handleConfirmClose(lead) {
    try {
      const closure = createRegistrationClosure({ actor, lead: leads.find(matchCurrentLead), history, createHistoryEntry })
      setLeads(replaceLead(lead.leadId, closure.lead)); setFollowups(completeFollowupsForClosedLead(followups, lead.leadId)); setHistory([...history, closure.historyEntry])
      setPendingClose(null); setNotice(`${lead.fullName} moved to Closed.`); setErrorMessage('')
    } catch (error) {
      logError(error, { filename: 'PipelinePage.jsx', functionName: 'handleConfirmClose', context: 'Closing a Registration lead from Pipeline' })
      setErrorMessage(error instanceof Error ? error.message : 'The lead could not be closed.')
    }
    /** Find the current version of the selected lead. @param {object} current @returns {boolean} */
    function matchCurrentLead(current) { return current.leadId === lead.leadId }
  }
  /** Replace a lead record immutably in the shared session collection. @param {string} leadId @param {object} updated @returns {Array<object>} */
  function replaceLead(leadId, updated) { return leads.map(replaceSelectedLead)
    /** Replace only the matching lead and retain all other references. @param {object} item @returns {object} */
    function replaceSelectedLead(item) { return item.leadId === leadId ? updated : item }
  }
  /** Update the active mock staff identity and clear stale operation feedback. @param {Event} event @returns {void} */
  function handleActorChange(event) { setActorId(event.target.value); setNotice(''); setErrorMessage('') }
  /** Update one search/filter input without mutating the filter object. @param {string} key @param {string} value @returns {void} */
  function updateFilter(key, value) { setFilters({ ...filters, [key]: value }) }
  /** Handle global lead search input changes. @param {Event} event @returns {void} */
  function handleSearchChange(event) { updateFilter('query', event.target.value) }
  /** Handle stage-independent priority filtering. @param {Event} event @returns {void} */
  function handlePriorityChange(event) { updateFilter('priority', event.target.value) }
  /** Handle lead source filtering. @param {Event} event @returns {void} */
  function handleSourceChange(event) { updateFilter('source', event.target.value) }
  /** Open details for one lead card. @param {object} lead @returns {void} */
  function handleView(lead) { setSelectedLeadId(lead.leadId) }
  /** Close the selected details dialog. @returns {void} */
  function closeDetails() { setSelectedLeadId('') }
  /** Close the transfer confirmation without changing the lead. @returns {void} */
  function closeTransfer() { setPendingTransfer(null); setTransferError('') }
  /** Open the stage-select menu and start an authorized move using the same drop workflow. @param {object} lead @param {Event} event @returns {void} */
  function handleMoveSelect(lead, event) { const status = event.target.value; event.target.value = displayLeadStatus(lead.leadStatus); if (status) requestMove(lead, status) }
  /** Build a user-facing activity timeline for the currently selected lead. @returns {Array<object>} */
  function selectedTimeline() { return selectedLead ? buildLeadTimeline({ lead: selectedLead, users, historyRecords: history }) : [] }
  /** Resolve comments with commenter names and role labels for lead details. @returns {Array<object>} */
  function selectedComments() {
    return selectedLead ? comments.filter(isSelectedComment).map(withCommentAuthor) : []
    /** Keep comments attached to the selected lead. @param {object} comment @returns {boolean} */
    function isSelectedComment(comment) { return comment.leadId === selectedLead.leadId }
    /** Attach display author metadata to a comment. @param {object} comment @returns {object} */
    function withCommentAuthor(comment) { const author = users.find(findCommentAuthor); return { ...comment, authorName: author?.fullName || 'Innovex staff', authorRole: author?.role || 'Staff' }
      /** Resolve the user who authored one comment. @param {object} user @returns {boolean} */
      function findCommentAuthor(user) { return user.userId === comment.userId }
    }
  }
  /** Render one stage heading and its matching draggable lead cards. @param {object} group @returns {JSX.Element} */
  function renderStage(group) { return <PipelineColumn key={group.status} group={group} draggedLeadId={draggedLeadId} actor={actor} users={users} transfers={transfers} onDragStart={handleDragStart} onDragEnd={handleDragEnd} onDragOver={handleDragOver} onDrop={handleDrop} onView={handleView} onMove={handleMoveSelect} /> }
  /** Render a role option in the acting-staff selector. @param {object} user @returns {JSX.Element} */
  function renderActor(user) { return user.active && <option key={user.userId} value={user.userId}>{user.fullName} — {user.role}</option> }

  return <>
    <PageHeader title="Pipeline" />
    <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
      <div><p className="text-sm text-slate-500">Move leads through the shared workflow. Stage changes follow staff role permissions.</p><p className="mt-1 text-xs text-slate-400">{filteredLeads.length} of {leads.length} leads</p></div>
      <label className="text-xs font-semibold text-slate-500">Acting staff<select aria-label="Acting staff" value={actorId} onChange={handleActorChange} className="mt-1 block min-w-60 rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm font-medium text-slate-700">{users.map(renderActor)}</select></label>
    </div>
    <Card className="mb-5 p-4"><div className="grid gap-3 md:grid-cols-[minmax(14rem,1fr)_12rem_12rem]">
      <label className="relative"><span className="sr-only">Search leads</span><Search size={16} className="absolute left-3 top-3 text-slate-400" /><Input value={filters.query} onChange={handleSearchChange} placeholder="Search leads by name, phone, or lead ID" className="pl-9" /></label>
      <label className="text-xs font-medium text-slate-500">Priority<select aria-label="Filter by priority" value={filters.priority} onChange={handlePriorityChange} className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700"><option value="">All priorities</option><option>High</option><option>Medium</option><option>Low</option></select></label>
      <label className="text-xs font-medium text-slate-500">Source<select aria-label="Filter by source" value={filters.source} onChange={handleSourceChange} className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700"><option value="">All sources</option><option>Inbound</option><option>Outbound</option><option>Meta</option><option>Website</option><option>Referral</option></select></label>
    </div></Card>
    {notice && <div role="status" className="mb-4 rounded-lg border border-emerald-100 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{notice}</div>}
    {errorMessage && <Card className="mb-4 p-4"><p role="alert" className="text-sm text-rose-700">{errorMessage}</p></Card>}
    <div className="flex snap-x gap-4 overflow-x-auto pb-4" aria-label="Lead pipeline stages">{groups.map(renderStage)}</div>
    <AllLeadDetailsModal key={selectedLead?.leadId || 'pipeline-details'} lead={selectedLead} user={selectedUser} comments={selectedComments()} timeline={selectedTimeline()} permissions={{ addComment: false, canEdit: false }} onClose={closeDetails} onEdit={closeDetails} onAddComment={noComment} />
    <TransferLeadModal key={pendingTransfer?.lead.leadId || 'pipeline-transfer'} lead={pendingTransfer?.lead || null} recipients={transferRecipients} destinationRole={pendingTransfer?.plan.transferPlan.destinationRole} nextStatus={pendingTransfer?.plan.nextStatus} error={transferError} onClose={closeTransfer} onConfirm={handleConfirmTransfer} />
    <CloseRegistrationModal lead={pendingClose} onClose={closeCloseDialog} onConfirm={handleConfirmClose} />
  </>

  /** Reject comment writes from this view while keeping detail rendering read-only. @returns {{valid: boolean, error: string}} */
  function noComment() { return { valid: false, error: 'Comments are managed in the lead workflow pages.' } }
  /** Close the pending lead closure dialog without changing status. @returns {void} */
  function closeCloseDialog() { setPendingClose(null) }
}

/** Display one stage column and enforce role permissions for both drag and accessible select actions. @param {object} props @returns {JSX.Element} */
function PipelineColumn({ group, draggedLeadId, actor, users: staff, transfers, onDragStart, onDragEnd, onDragOver, onDrop, onView, onMove }) {
  const color = stageColor[group.status]
  /** Render one lead card in this stage and expose keyboard-friendly movement controls. @param {object} lead @returns {JSX.Element} */
  function renderLead(lead) { return <PipelineLeadCard key={lead.leadId} lead={lead} dragged={draggedLeadId === lead.leadId} actor={actor} users={staff} transfers={transfers} status={group.status} onDragStart={onDragStart} onDragEnd={onDragEnd} onView={onView} onMove={onMove} /> }
  /** Render the current stage's lead card count. @returns {JSX.Element} */
  function renderCount() { return <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${color.badge}`}>{group.leads.length}</span> }
  return <section onDragOver={onDragOver} onDrop={handleDrop} aria-label={`${group.status} stage`} className="w-[min(84vw,19rem)] shrink-0 snap-start rounded-xl border border-slate-200 bg-slate-50/80 p-3 dark:border-slate-700 dark:bg-slate-900/70 sm:w-80">
    <header className="mb-3 flex items-center justify-between border-b border-slate-200 pb-3 dark:border-slate-700"><div className="flex items-center gap-2"><span className={`size-2.5 rounded-full ${color.dot}`} /><h2 className="text-sm font-semibold text-slate-800 dark:text-slate-100">{group.status}</h2></div>{renderCount()}</header>
    <div className="max-h-[calc(100vh-22rem)] min-h-40 space-y-3 overflow-y-auto pr-1">
      {group.leads.length ? group.leads.map(renderLead) : <p className="rounded-lg border border-dashed border-slate-300 px-3 py-7 text-center text-xs text-slate-500 dark:border-slate-700">No leads in this stage</p>}
    </div>
  </section>
  /** Delegate dropped lead details to the page level stage action handler. @param {Event} event @returns {void} */
  function handleDrop(event) { onDrop(event, group.status) }
}

/** Render a draggable lead summary and only expose stage actions allowed for the selected staff role. @param {object} props @returns {JSX.Element} */
function PipelineLeadCard({ lead, dragged, actor, users, transfers, status, onDragStart, onDragEnd, onView, onMove }) {
  const visibleStatus = displayLeadStatus(lead.leadStatus)
  const movableStages = PIPELINE_STAGES.filter(isPermittedStage)
  /** Keep only target stages whose transition/transfer/closure is authorized for this lead and actor. @param {string} nextStatus @returns {boolean} */
  function isPermittedStage(nextStatus) { return Boolean(getPipelineMovePlan({ lead, nextStatus, actor, users, transfers })) }
  /** Render one valid destination option in the accessible movement select. @param {string} nextStatus @returns {JSX.Element} */
  function renderTarget(nextStatus) { return <option key={nextStatus} value={nextStatus}>{nextStatus}</option> }
  /** Route keyboard-accessible select movement to the same validated page handler as drag and drop. @param {Event} event @returns {void} */
  function handleSelectMove(event) { onMove(lead, event) }
  /** Open the shared read-only lead details modal. @returns {void} */
  function handleView() { onView(lead) }
  const color = stageColor[status]
  return <article draggable onDragStart={handleStart} onDragEnd={onDragEnd} className={`rounded-lg border border-slate-200 bg-white p-3 shadow-sm transition dark:border-slate-700 dark:bg-slate-800 ${dragged ? 'opacity-50' : 'hover:-translate-y-0.5 hover:shadow-md'}`}>
    <div className="flex items-start justify-between gap-2"><div><p className="font-mono text-[11px] font-medium text-slate-400">{lead.leadId}</p><button type="button" onClick={handleView} className="mt-1 text-left text-sm font-semibold text-slate-800 hover:text-indigo-700 dark:text-slate-100">{lead.fullName}</button></div><GripVertical size={16} aria-hidden="true" className="mt-1 shrink-0 cursor-grab text-slate-400" /></div>
    <p className="mt-1 text-xs text-slate-500">{lead.phone}</p>
    <div className="mt-3 flex flex-wrap items-center gap-2"><PriorityBadge priority={lead.priority} /><Badge className={color.badge}>{lead.leadSource}</Badge></div>
    <p className="mt-3 truncate text-xs text-slate-500">{lead.interestedProgram || 'Course not selected'}</p>
    <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5 dark:border-slate-700"><span className="text-[11px] text-slate-400">{visibleStatus}</span>{movableStages.length > 0 && <label className="flex items-center gap-1 text-[11px] font-medium text-indigo-700 dark:text-indigo-300"><span className="sr-only">Move {lead.fullName} from {visibleStatus}</span><select aria-label={`Move ${lead.fullName} from ${visibleStatus}`} defaultValue="" onChange={handleSelectMove} className="max-w-32 rounded-md border border-slate-200 bg-white px-2 py-1.5 text-xs dark:border-slate-600 dark:bg-slate-900"><option value="">Move to…</option>{movableStages.map(renderTarget)}</select><ArrowRight size={13} /></label>}</div>
  </article>
  /** Provide the card's lead ID to the drag source and retain compatibility with browsers using the drag data store. @param {Event} event @returns {void} */
  function handleStart(event) { onDragStart(event, lead) }
}

const stageColor = {
  'New Lead': { dot: 'bg-sky-500', badge: 'bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300' },
  'Follow-up': { dot: 'bg-amber-500', badge: 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300' },
  'Walked-in': { dot: 'bg-violet-500', badge: 'bg-violet-50 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300' },
  Registration: { dot: 'bg-indigo-500', badge: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300' },
  Closed: { dot: 'bg-emerald-500', badge: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300' },
}
