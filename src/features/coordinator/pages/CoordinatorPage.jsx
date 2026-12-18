import { useState } from 'react'
import { users } from '../../../utils/mockData.js'
import Card from '../../../components/common/Card.jsx'
import PageHeader from '../../../components/common/PageHeader.jsx'
import AllLeadDetailsModal from '../../allLeads/components/AllLeadDetailsModal.jsx'
import AllLeadEditModal from '../../allLeads/components/AllLeadEditModal.jsx'
import { useAllLeadsData } from '../../allLeads/AllLeadsDataContext.jsx'
import { buildLeadTimeline } from '../../allLeads/utils/leadManagement.js'
import { canCloseRegistration, completeFollowupsForClosedLead, createRegistrationClosure, synchronizeRegistrationFollowup } from '../utils/coordinatorData.js'
import { createHistoryEntry, createLeadAssignment, reassignOpenFollowups } from '../../allLeads/utils/leadWorkflows.js'
import { logError } from '../../../utils/logger.js'
import { buildRegistrationRows } from '../utils/coordinatorData.js'
import RegistrationTable from '../components/RegistrationTable.jsx'
import CloseRegistrationModal from '../components/CloseRegistrationModal.jsx'

const COORDINATOR_ID = 'U007'

/** Render Coordinator Registration management, assignment editing, and confirmed lead closure. @returns {JSX.Element} */
export default function CoordinatorPage() {
  const { leads, setLeads, followups, setFollowups, assignments, setAssignments, comments, history, setHistory } = useAllLeadsData()
  const [actorId] = useState(COORDINATOR_ID)
  const [viewLeadId, setViewLeadId] = useState('')
  const [editLeadId, setEditLeadId] = useState('')
  const [closeLeadId, setCloseLeadId] = useState('')
  const [notice, setNotice] = useState('')
  const [errorMessage, setErrorMessage] = useState('')
  const actor = users.find(matchesActor)
  const rows = buildRegistrationRows(leads, users)
  const viewLead = leads.find(matchesViewLead) || null
  const editLead = leads.find(matchesEditLead) || null
  const pendingCloseLead = leads.find(matchesCloseLead) || null

  /** Resolve the fixed demo Center Coordinator identity. @param {object} user @returns {boolean} */
  function matchesActor(user) { return user.userId === actorId && user.active && user.role === 'Center Coordinator' }
  /** Resolve a lead selected for details. @param {object} lead @returns {boolean} */
  function matchesViewLead(lead) { return lead.leadId === viewLeadId }
  /** Resolve a lead selected for editing. @param {object} lead @returns {boolean} */
  function matchesEditLead(lead) { return lead.leadId === editLeadId }
  /** Resolve a lead awaiting closure confirmation. @param {object} lead @returns {boolean} */
  function matchesCloseLead(lead) { return lead.leadId === closeLeadId }
  /** Keep active Telecallers and Counsellors eligible for reassignment. @param {object} user @returns {boolean} */
  function isAssignableStaff(user) { return user.active && ['Telecaller', 'Counsellor'].includes(user.role) }
  /** Open a selected Registration lead in the shared details modal. @param {object} row @returns {void} */
  function handleView(row) { if (row.lead.leadStatus === 'Registration') setViewLeadId(row.lead.leadId) }
  /** Open the shared editable form for authorized Coordinator assignment and details. @param {object} row @returns {void} */
  function handleEdit(row) { if (actor?.role === 'Center Coordinator' && row.lead.leadStatus === 'Registration') setEditLeadId(row.lead.leadId) }
  /** Request a confirmation before closing the selected Registration lead. @param {object} lead @returns {void} */
  function handleRequestClose(lead) { if (canCloseRegistration(actor, lead)) setCloseLeadId(lead.leadId) }
  /** Save allowed Coordinator edits and record reassignment ownership and audit history. @param {string} leadId @param {object} changes @returns {void} */
  function handleSaveLead(leadId, changes) {
    try {
      const before = findLead(leads, leadId)
      if (!canCloseRegistration(actor, before)) throw new Error('Only a Center Coordinator can edit a lead in Registration.')
      const assignee = users.find(matchesNextAssignee) || users.find(matchesCurrentAssignee)
      if (!assignee) throw new Error('Select an active Telecaller or Counsellor for this lead.')
      const updated = { ...before, ...changes, leadStatus: before.leadStatus }
      const now = new Date()
      const nextHistory = [...history]
      let nextFollowups = followups
      if (before.assignedSalespersonId !== updated.assignedSalespersonId) {
        const assignment = createLeadAssignment({ lead: before, actor, assignee, users, assignments, now })
        setAssignments([...assignments, assignment])
        nextFollowups = reassignOpenFollowups(nextFollowups, leadId, assignee.userId)
        nextHistory.push(createHistoryEntry({ history: nextHistory, leadId, actionType: 'reassignment', previousValue: before.assignedSalespersonId, newValue: assignee.userId, performedByUserId: actor.userId, details: `Registration reassigned to ${assignee.fullName}.`, now }))
      }
      if (before.followUpDate !== updated.followUpDate || before.followUpTime !== updated.followUpTime) {
        nextFollowups = synchronizeRegistrationFollowup(nextFollowups, updated, actor)
        nextHistory.push(createHistoryEntry({ history: nextHistory, leadId, actionType: before.followUpDate ? 'follow-up-rescheduled' : 'follow-up-scheduled', previousValue: formatSchedule(before), newValue: formatSchedule(updated), performedByUserId: actor.userId, details: 'Center Coordinator updated the registration follow-up deadline.', now }))
      }
      if (nextFollowups !== followups) setFollowups(nextFollowups)
      if (nextHistory.length !== history.length) setHistory(nextHistory)
      setLeads(replaceLead(leads, leadId, updated)); setEditLeadId(''); setErrorMessage(''); setNotice('Registration details saved for this session.')
    } catch (error) {
      logError(error, { filename: 'CoordinatorPage.jsx', functionName: 'handleSaveLead', context: 'Saving registration and staff assignment' })
      setErrorMessage(error instanceof Error ? error.message : 'Registration details could not be saved.')
    }
    /** Resolve the proposed active assignable staff identity. @param {object} user @returns {boolean} */
    function matchesNextAssignee(user) { return user.userId === changes.assignedSalespersonId && isAssignableStaff(user) }
    /** Permit unchanged current active assignment while the editor selects only Telecallers or Counsellors. @param {object} user @returns {boolean} */
    function matchesCurrentAssignee(user) { return user.userId === findLead(leads, leadId)?.assignedSalespersonId && user.active }
  }
  /** Close a Registration lead with role/status validation and a complete audit entry. @param {object} lead @returns {void} */
  function handleConfirmClose(lead) {
    try {
      const currentLead = findLead(leads, lead.leadId)
      if (!canCloseRegistration(actor, currentLead)) throw new Error('Only an active Center Coordinator can close a lead that remains in Registration.')
      const now = new Date()
      const closure = createRegistrationClosure({ actor, lead: currentLead, history, createHistoryEntry, now })
      setLeads(replaceLead(leads, lead.leadId, closure.lead)); setFollowups(completeFollowupsForClosedLead(followups, lead.leadId)); setHistory([...history, closure.historyEntry]); setCloseLeadId(''); setViewLeadId(''); setNotice(`${lead.fullName} was marked Closed.`); setErrorMessage('')
    } catch (error) {
      logError(error, { filename: 'CoordinatorPage.jsx', functionName: 'handleConfirmClose', context: 'Closing registration lead' })
      setErrorMessage(error instanceof Error ? error.message : 'The registration could not be closed.')
    }
  }
  /** Replace one record in a cloned leads collection. @param {Array} records @param {string} leadId @param {object} updated @returns {Array} */
  function replaceLead(records, leadId, updated) { return records.map(replaceMatchingLead)
    /** Match the selected lead for replacement. @param {object} lead @returns {object} */
    function replaceMatchingLead(lead) { return lead.leadId === leadId ? updated : lead }
  }
  /** Format a lead follow-up schedule for audit trail fields. @param {object} lead @returns {string} */
  function formatSchedule(lead) { return lead.followUpDate ? `${lead.followUpDate}${lead.followUpTime ? ` ${lead.followUpTime}` : ''}` : '' }
  /** Resolve one lead in current session state by ID. @param {Array} records @param {string} leadId @returns {object|null} */
  function findLead(records, leadId) { return records.find(matchesLeadId) || null
    /** Match a lead using its stable identifier. @param {object} lead @returns {boolean} */
    function matchesLeadId(lead) { return lead.leadId === leadId }
  }
  /** Resolve chronological comments with author names and roles for lead details. @param {object|null} lead @returns {Array} */
  function commentsFor(lead) {
    if (!lead) return []
    return comments.filter(isLeadComment).map(resolveAuthor)
    /** Keep comments for this selected lead. @param {object} comment @returns {boolean} */
    function isLeadComment(comment) { return comment.leadId === lead.leadId }
    /** Attach the comment author display identity. @param {object} comment @returns {object} */
    function resolveAuthor(comment) { const author = users.find(isCommentAuthor); return { ...comment, authorName: author?.fullName || 'Innovex staff', authorRole: author?.role || 'Staff' }
      /** Match a user as the comment author. @param {object} user @returns {boolean} */
      function isCommentAuthor(user) { return user.userId === comment.userId }
    }
  }
  /** Build the current lead timeline from shared audit records. @param {object|null} lead @returns {Array} */
  function timelineFor(lead) { return lead ? buildLeadTimeline({ lead, users, historyRecords: history }) : [] }
  /** Close the lead details dialog. @returns {void} */
  function closeDetails() { setViewLeadId('') }
  /** Open the selected lead's edit form from details. @returns {void} */
  function editViewedLead() { if (viewLead && canCloseRegistration(actor, viewLead)) setEditLeadId(viewLead.leadId); closeDetails() }
  /** Close the Coordinator editor. @returns {void} */
  function closeEditor() { setEditLeadId('') }
  /** Close closure confirmation. @returns {void} */
  function closeConfirmation() { setCloseLeadId('') }
  /** Dismiss the operation success message. @returns {void} */
  function dismissNotice() { setNotice('') }

  if (!actor) return <Card className="p-6"><p role="alert" className="text-sm text-rose-700">An active Center Coordinator identity is required.</p></Card>
  return <>
    <PageHeader title="Center Coordinator" />
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3"><p className="text-sm text-slate-500">Manage {rows.length} registrations, staff assignments, and closure decisions.</p><span className="rounded-full bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700">{actor.fullName} · {actor.role}</span></div>
    {notice && <div role="status" className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900 shadow-xs dark:border-emerald-700/60 dark:bg-emerald-900/40 dark:text-white"><span>{notice}</span><button type="button" onClick={dismissNotice} aria-label="Dismiss notification" className="rounded-md px-1.5 py-0.5 text-base leading-none opacity-75 transition hover:bg-emerald-200/50 hover:opacity-100 dark:hover:bg-emerald-800/60">×</button></div>}
    {errorMessage && <Card className="mb-4 p-4"><p role="alert" className="text-sm text-rose-700">{errorMessage}</p></Card>}
    <RegistrationTable rows={rows} followups={followups} onView={handleView} onEdit={handleEdit} onClose={handleRequestClose} />
    <AllLeadDetailsModal key={viewLead?.leadId || 'closed'} lead={viewLead} user={users.find(isLeadAssignee) || null} comments={commentsFor(viewLead)} timeline={timelineFor(viewLead)} permissions={{ canEdit: Boolean(viewLead && canCloseRegistration(actor, viewLead)), addComment: false }} onClose={closeDetails} onEdit={editViewedLead} onAddComment={noComment} />
    <AllLeadEditModal key={editLead?.leadId || 'edit-closed'} lead={editLead} leads={leads} users={users} permissions={{ role: 'Center Coordinator', editAllFields: true, editSource: true, editAssignment: true, editStatus: false }} onClose={closeEditor} onSave={handleSaveLead} />
    <CloseRegistrationModal lead={pendingCloseLead && canCloseRegistration(actor, pendingCloseLead) ? pendingCloseLead : null} onClose={closeConfirmation} onConfirm={handleConfirmClose} />
  </>

  /** Resolve the active assignee for details display. @param {object} user @returns {boolean} */
  function isLeadAssignee(user) { return viewLead?.assignedSalespersonId === user.userId }
  /** Reject comment additions in this registration-focused interface. @returns {{valid: boolean, error: string}} */
  function noComment() { return { valid: false, error: 'Comments are managed in their role workflow.' } }
}
