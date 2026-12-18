import { useState } from 'react'
import { users } from '../../../utils/mockData.js'
import Card from '../../../components/common/Card.jsx'
import PageHeader from '../../../components/common/PageHeader.jsx'
import LeadTable from '../../telecaller/components/LeadTable.jsx'
import TransferLeadModal from '../../telecaller/components/TransferLeadModal.jsx'
import AllLeadDetailsModal from '../../allLeads/components/AllLeadDetailsModal.jsx'
import { useAllLeadsData } from '../../allLeads/AllLeadsDataContext.jsx'
import { buildLeadTimeline, createLeadComment, sortLeadComments } from '../../allLeads/utils/leadManagement.js'
import { createHistoryEntry, createRoleBasedTransfer, createTransferAssignment, getLeadTransferPlan, reassignOpenFollowups, canCommentOnLead } from '../../allLeads/utils/leadWorkflows.js'
import { logError } from '../../../utils/logger.js'
import CounsellingEditModal from '../components/CounsellingEditModal.jsx'
import { buildCounsellorRows, formatCounsellingSchedule, synchronizeCounsellingFollowups } from '../utils/counsellorData.js'

const DEFAULT_COUNSELLOR_ID = 'U004'

/** Render assigned Walked-in leads and manage counselling, comments, schedules, and registration handoffs in session state. @returns {JSX.Element} */
export default function CounsellorPage() {
  const { leads, setLeads, followups, setFollowups, comments, setComments, assignments, setAssignments, transfers, setTransfers, history, setHistory } = useAllLeadsData()
  const [actorId, setActorId] = useState(DEFAULT_COUNSELLOR_ID)
  const [selectedLeadId, setSelectedLeadId] = useState('')
  const [editingLeadId, setEditingLeadId] = useState('')
  const [transferLeadId, setTransferLeadId] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const counsellors = users.filter(isActiveCounsellor)
  const actor = users.find(matchesActor) || counsellors[0]
  const rows = buildCounsellorRows({ leads, users, transfers, counsellorId: actor?.userId })
  const selectedLead = leads.find(matchesSelectedLead) || null
  const editingLead = leads.find(matchesEditingLead) || null
  const transferLead = leads.find(matchesTransferLead) || null
  const transferPlan = transferLead ? getLeadTransferPlan({ lead: transferLead, actor, users, transfers }) : null
  const recipients = users.filter(isActiveCoordinator)

  /** Test whether a staff record is an active Counsellor. @param {object} user @returns {boolean} */
  function isActiveCounsellor(user) { return user.active && user.role === 'Counsellor' }
  /** Test whether a staff record matches the currently selected actor. @param {object} user @returns {boolean} */
  function matchesActor(user) { return user.userId === actorId && isActiveCounsellor(user) }
  /** Test whether a staff record is an active Coordinator transfer recipient. @param {object} user @returns {boolean} */
  function isActiveCoordinator(user) { return user.active && user.role === 'Center Coordinator' }
  /** Resolve the currently selected lead from shared state. @param {object} lead @returns {boolean} */
  function matchesSelectedLead(lead) { return lead.leadId === selectedLeadId }
  /** Resolve the currently edited lead from shared state. @param {object} lead @returns {boolean} */
  function matchesEditingLead(lead) { return lead.leadId === editingLeadId }
  /** Resolve the lead awaiting transfer confirmation. @param {object} lead @returns {boolean} */
  function matchesTransferLead(lead) { return lead.leadId === transferLeadId }
  /** Change the demo Counsellor identity and clear stale feedback. @param {Event} event @returns {void} */
  function handleActorChange(event) { setActorId(event.target.value); setSelectedLeadId(''); setEditingLeadId(''); setError(''); setNotice('') }
  /** Open lead details for a row still assigned to this Counsellor. @param {object} row @returns {void} */
  function handleView(row) { if (isOwnedWalkedIn(row.lead)) setSelectedLeadId(row.lead.leadId) }
  /** Open the counselling editor for an assigned Walked-in lead. @param {object} row @returns {void} */
  function handleEdit(row) { if (isOwnedWalkedIn(row.lead)) setEditingLeadId(row.lead.leadId) }
  /** Open details with comment entry for an assigned lead. @param {object} row @returns {void} */
  function handleComment(row) { handleView(row) }
  /** Confirm that the lead still belongs to the active Counsellor and remains Walked-in. @param {object|null} lead @returns {boolean} */
  function isOwnedWalkedIn(lead) { return Boolean(actor?.active && actor.role === 'Counsellor' && lead?.leadStatus === 'Walked-in' && lead.assignedSalespersonId === actor.userId) }
  /** Open the role-based Registration transfer dialog for an eligible lead. @param {object} lead @returns {void} */
  function handleTransfer(lead) {
    const plan = getLeadTransferPlan({ lead, actor, users, transfers })
    if (!plan || plan.destinationRole !== 'Center Coordinator' || plan.nextStatus !== 'Registration') { setError('This Walked-in lead is not eligible for transfer.'); return }
    setError(''); setTransferLeadId(lead.leadId)
  }
  /** Save permitted counselling details, pending follow-ups, and audit history for an owned lead. @param {string} leadId @param {object} draft @returns {void} */
  function handleSaveCounselling(leadId, draft) {
    try {
      const oldLead = leads.find(matchesLeadId)
      if (!oldLead || !isOwnedWalkedIn(oldLead)) throw new Error('This lead is no longer assigned to this Counsellor.')
      const updated = { ...oldLead, interestedProgram: draft.interestedProgram, counsellingRemarks: draft.counsellingRemarks, studentRequirements: draft.studentRequirements, counsellingOutcome: draft.counsellingOutcome, followUpDate: draft.followUpDate, followUpTime: draft.followUpTime }
      const nextHistory = [...history]
      const now = new Date()
      if (hasCounsellingChanged(oldLead, updated)) nextHistory.push(createHistoryEntry({ history: nextHistory, leadId, actionType: 'counselling-updated', previousValue: `${oldLead.interestedProgram || ''} | ${oldLead.counsellingOutcome || 'In progress'}`, newValue: `${updated.interestedProgram} | ${updated.counsellingOutcome}`, performedByUserId: actor.userId, details: counsellingDetails(updated), now }))
      if (oldLead.followUpDate !== updated.followUpDate || oldLead.followUpTime !== updated.followUpTime) nextHistory.push(createHistoryEntry({ history: nextHistory, leadId, actionType: oldLead.followUpDate ? 'follow-up-rescheduled' : 'follow-up-scheduled', previousValue: formatCounsellingSchedule(oldLead), newValue: formatCounsellingSchedule(updated), performedByUserId: actor.userId, details: 'Counsellor updated the follow-up schedule.', now }))
      setLeads(replaceLead(leads, leadId, updated))
      if (oldLead.followUpDate !== updated.followUpDate || oldLead.followUpTime !== updated.followUpTime) setFollowups(synchronizeCounsellingFollowups(followups, updated, actor, now))
      setHistory(nextHistory); setEditingLeadId(''); setNotice('Counselling details saved for this session.'); setError('')
    } catch (failure) {
      logError(failure, { filename: 'CounsellorPage.jsx', functionName: 'handleSaveCounselling', context: 'Saving counselling record and schedule' })
      setError(failure instanceof Error ? failure.message : 'Counselling details could not be saved.')
    }
    /** Match the lead currently being saved by ID. @param {object} lead @returns {boolean} */
    function matchesLeadId(lead) { return lead.leadId === leadId }
    /** Detect whether any counselling field changed. @param {object} before @param {object} after @returns {boolean} */
    function hasCounsellingChanged(before, after) { return ['interestedProgram', 'counsellingRemarks', 'studentRequirements', 'counsellingOutcome'].some((field) => before[field] !== after[field]) }
    /** Describe the counselling changes without copying sensitive authentication values. @param {object} lead @returns {string} */
    function counsellingDetails(lead) { return `Course: ${lead.interestedProgram}; outcome: ${lead.counsellingOutcome}.` }
  }
  /** Keep a lead collection immutable while replacing the matching lead. @param {Array} collection @param {string} leadId @param {object} updated @returns {Array} */
  function replaceLead(collection, leadId, updated) { return collection.map(replaceMatchingLead) 
    /** Replace the one matching lead record. @param {object} lead @returns {object} */
    function replaceMatchingLead(lead) { return lead.leadId === leadId ? updated : lead }
  }
  /** Add an authorized comment and append its audit record. @param {string} leadId @param {string} text @returns {{valid: boolean, error: string}} */
  function handleAddComment(leadId, text) {
    try {
      const lead = leads.find(matchesCommentLead)
      if (!isOwnedWalkedIn(lead) || !canCommentOnLead({ actor, lead })) return { valid: false, error: 'Comments are limited to Walked-in leads assigned to this Counsellor.' }
      const result = createLeadComment({ leadId, text, user: actor, comments })
      if (!result.valid) return { valid: false, error: result.error }
      const entry = createHistoryEntry({ history, leadId, actionType: 'comment-added', newValue: result.comment.commentText, performedByUserId: actor.userId, details: 'Counsellor comment added.', now: new Date() })
      setComments([...comments, result.comment]); setHistory([...history, entry]); setNotice('Comment added to lead history.')
      return { valid: true, error: '' }
    } catch (failure) {
      logError(failure, { filename: 'CounsellorPage.jsx', functionName: 'handleAddComment', context: 'Adding counselling comment' })
      return { valid: false, error: 'The comment could not be added. Please try again.' }
    }
    /** Match the lead being commented on. @param {object} item @returns {boolean} */
    function matchesCommentLead(item) { return item.leadId === leadId }
  }
  /** Record confirmed transfer state, assignment, open follow-up ownership, and audit history. @param {string} destinationUserId @returns {void} */
  function handleConfirmTransfer(destinationUserId) {
    try {
      const lead = leads.find(matchesTransferId)
      const recipient = users.find(matchesRecipient)
      if (!lead || !recipient || !transferPlan) throw new Error('This lead or transfer option is no longer available.')
      const result = createRoleBasedTransfer({ lead, actor, destinationUser: recipient, users, transfers, plan: transferPlan })
      if (result.lead.leadStatus !== 'Registration' || recipient.role !== 'Center Coordinator') throw new Error('Only an eligible Walked-in lead can be transferred to Registration in this phase.')
      const assignment = createTransferAssignment({ lead, actor, recipient, users, assignments })
      const entry = createHistoryEntry({ history, leadId: lead.leadId, actionType: 'transfer', previousValue: lead.leadStatus, newValue: result.lead.leadStatus, performedByUserId: actor.userId, details: `Transferred from Counsellor to Center Coordinator (${recipient.fullName}).`, now: new Date() })
      setLeads(replaceLead(leads, lead.leadId, result.lead)); setFollowups(reassignOpenFollowups(followups, lead.leadId, recipient.userId))
      setAssignments([...assignments, assignment]); setTransfers([...transfers, result.transfer]); setHistory([...history, entry])
      setTransferLeadId(''); setSelectedLeadId(''); setNotice(`Transferred to ${recipient.fullName}; status changed to Registration.`); setError('')
    } catch (failure) {
      logError(failure, { filename: 'CounsellorPage.jsx', functionName: 'handleConfirmTransfer', context: 'Transferring Walked-in lead to Registration' })
      setError(failure instanceof Error ? failure.message : 'The transfer could not be completed.')
    }
    /** Match the lead awaiting transfer confirmation. @param {object} lead @returns {boolean} */
    function matchesTransferId(lead) { return lead.leadId === transferLeadId }
    /** Match the selected transfer recipient. @param {object} user @returns {boolean} */
    function matchesRecipient(user) { return user.userId === destinationUserId }
  }
  /** Build chronological comments with author names and roles for the detail dialog. @param {object|null} lead @returns {Array} */
  function commentsFor(lead) {
    if (!lead) return []
    return sortLeadComments(comments.filter(isLeadComment).map(resolveCommentAuthor))
    /** Match comments for the selected lead. @param {object} comment @returns {boolean} */
    function isLeadComment(comment) { return comment.leadId === lead.leadId }
    /** Resolve the commenter staff identity for display. @param {object} comment @returns {object} */
    function resolveCommentAuthor(comment) { const author = users.find(matchesCommenter); return { ...comment, authorName: author?.fullName || 'Innovex staff', authorRole: author?.role || 'Staff' }
      /** Match comment author ID. @param {object} user @returns {boolean} */
      function matchesCommenter(user) { return user.userId === comment.userId }
    }
  }
  /** Build normalized audit events for one lead using shared history state. @param {object|null} lead @returns {Array} */
  function timelineFor(lead) { return lead ? buildLeadTimeline({ lead, users, historyRecords: history }) : [] }
  /** Confirm the current Counsellor may transfer the row lead. @param {object} lead @returns {boolean} */
  function canTransfer(lead) { const plan = getLeadTransferPlan({ lead, actor, users, transfers }); return Boolean(plan && plan.destinationRole === 'Center Coordinator' && plan.nextStatus === 'Registration') }
  /** Render an active Counsellor option in the demo identity selector. @param {object} user @returns {JSX.Element} */
  function renderCounsellorOption(user) { return <option key={user.userId} value={user.userId}>{user.fullName}</option> }

  return <>
    <PageHeader title="Counsellor Dashboard" />
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><p className="text-sm text-slate-500">{actor?.fullName}: {rows.length} assigned Walked-in {rows.length === 1 ? 'lead' : 'leads'} awaiting counselling.</p><label className="flex items-center gap-2 text-xs font-medium text-slate-500">Acting Counsellor<select aria-label="Acting Counsellor identity" value={actor?.userId || ''} onChange={handleActorChange} className="max-w-64 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700">{counsellors.map(renderCounsellorOption)}</select></label></div>
    {notice && <div role="status" className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900 shadow-xs dark:border-emerald-700/60 dark:bg-emerald-900/40 dark:text-white"><span>{notice}</span><button type="button" onClick={() => setNotice('')} aria-label="Dismiss notice" className="rounded-md px-1.5 py-0.5 text-base leading-none opacity-75 transition hover:bg-emerald-200/50 hover:opacity-100 dark:hover:bg-emerald-800/60">×</button></div>}
    {error && <Card className="mb-4 p-4"><p role="alert" className="text-sm text-rose-700">{error}</p></Card>}
    <LeadTable mode="counsellor" rows={rows} users={counsellors} transferHistory={transfers} pendingFollowups={followups} permissions={{ canEdit: true, canDelete: false, hideDelete: true, canTransfer: true, canComment: true }} onView={handleView} onEdit={handleEdit} onComment={handleComment} onTransfer={handleTransfer} isTransferEligible={canTransfer} />
    <AllLeadDetailsModal key={selectedLead?.leadId || 'closed'} lead={selectedLead} user={actor} comments={commentsFor(selectedLead)} timeline={timelineFor(selectedLead)} permissions={{ canEdit: Boolean(selectedLead && isOwnedWalkedIn(selectedLead)), addComment: Boolean(selectedLead && isOwnedWalkedIn(selectedLead)) }} onClose={closeDetails} onEdit={editViewedLead} onAddComment={handleAddComment} counselling />
    <CounsellingEditModal key={editingLead?.leadId || 'edit-closed'} lead={editingLead && isOwnedWalkedIn(editingLead) ? editingLead : null} leads={leads} onClose={closeEditor} onSave={handleSaveCounselling} />
    <TransferLeadModal key={transferLead ? transferLead.leadId : 'transfer-closed'} lead={transferLead} recipients={recipients} destinationRole="Center Coordinator" nextStatus="Registration" error={error} onClose={closeTransfer} onConfirm={handleConfirmTransfer} />
  </>

  /** Close the currently viewed lead details. @returns {void} */
  function closeDetails() { setSelectedLeadId('') }
  /** Move from details into the permitted Counsellor editor. @returns {void} */
  function editViewedLead() { if (selectedLead && isOwnedWalkedIn(selectedLead)) setEditingLeadId(selectedLead.leadId); closeDetails() }
  /** Close the counselling editor. @returns {void} */
  function closeEditor() { setEditingLeadId('') }
  /** Close transfer confirmation and reset any transfer error message. @returns {void} */
  function closeTransfer() { setTransferLeadId(''); setError('') }
}
