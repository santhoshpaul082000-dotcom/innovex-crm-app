import { useState } from 'react'
import { users } from '../../../utils/mockData.js'
import Card from '../../../components/common/Card.jsx'
import PageHeader from '../../../components/common/PageHeader.jsx'
import DeleteLeadModal from '../../telecaller/components/DeleteLeadModal.jsx'
import LeadTable from '../../telecaller/components/LeadTable.jsx'
import TransferLeadModal from '../../telecaller/components/TransferLeadModal.jsx'
import { logError } from '../../../utils/logger.js'
import AllLeadDetailsModal from '../components/AllLeadDetailsModal.jsx'
import AllLeadEditModal from '../components/AllLeadEditModal.jsx'
import { useAllLeadsData } from '../AllLeadsDataContext.jsx'
import { buildAllLeadRows, buildLeadTimeline, createLeadComment, getLeadPermissions, removeLeadReferences, sortLeadComments } from '../utils/leadManagement.js'
import { canCommentOnLead, canTransitionLeadStatus, createHistoryEntry, createLeadAssignment, createRoleBasedTransfer, createTransferAssignment, getLeadTransferPlan, reassignOpenFollowups } from '../utils/leadWorkflows.js'

const DEFAULT_ACTOR_ID = 'U007'

/** Render all lead workflows with role-aware assignment, transfer, comments, and history in session state. @returns {JSX.Element} */
export default function AllLeadsPage() {
  const { leads, setLeads, followups, setFollowups, comments, setComments, assignments, setAssignments, transfers, setTransfers, history, setHistory } = useAllLeadsData()
  const [actorId, setActorId] = useState(DEFAULT_ACTOR_ID)
  const [selectedView, setSelectedView] = useState(null)
  const [selectedEdit, setSelectedEdit] = useState(null)
  const [selectedDelete, setSelectedDelete] = useState(null)
  const [selectedTransfer, setSelectedTransfer] = useState(null)
  const [transferError, setTransferError] = useState('')
  const [pageError, setPageError] = useState('')
  const [notice, setNotice] = useState('')
  const currentUser = findUser(actorId)
  const permissions = getLeadPermissions(currentUser.role)
  let tableRows = []
  let dataError = ''

  try {
    tableRows = buildAllLeadRows(leads, users)
  } catch (error) {
    logError(error, { filename: 'AllLeadsPage.jsx', functionName: 'buildAllLeadRows', context: 'Preparing All Leads table' })
    dataError = 'Lead data could not be prepared. Refresh and try again.'
  }

  /** Change the mock staff identity used to demonstrate role permissions. @param {Event} event @returns {void} */
  function handleActorChange(event) { setActorId(event.target.value); setNotice(''); setPageError('') }
  /** Open lead details for the chosen table row. @param {object} row @returns {void} */
  function handleView(row) { setSelectedView(row) }
  /** Open the editor only for a role that can change at least one lead field. @param {object} row @returns {void} */
  function handleEdit(row) { if (permissions.editAllFields || permissions.editStatus) setSelectedEdit(row.lead) }
  /** Open delete confirmation only for an authorized Coordinator. @param {object} row @returns {void} */
  function handleDelete(row) { if (permissions.deleteLead) setSelectedDelete(row.lead) }
  /** Open transfer confirmation after resolving the actor's permitted next-stage handoff. @param {object} lead @returns {void} */
  function handleTransfer(lead) {
    const plan = getLeadTransferPlan({ lead, actor: currentUser, users, transfers })
    if (!plan) { setTransferError('This lead is not eligible for transfer by the selected staff member.'); return }
    setTransferError('')
    setSelectedTransfer({ lead, plan })
  }
  /** Save allowed lead fields, assignment, status, and follow-up schedule with a normalized audit trail. @param {string} leadId @param {object} changes @returns {void} */
  function handleSaveLead(leadId, changes) {
    try {
      const oldLead = findLead(leads, leadId)
      if (!oldLead) throw new Error(`Lead ${leadId} is no longer available.`)
      const allowed = restrictChanges(changes, permissions)
      if (allowed.leadStatus && !canTransitionLeadStatus({ role: currentUser.role, previousStatus: oldLead.leadStatus, nextStatus: allowed.leadStatus })) throw new Error('That status transition is not available in this phase or for your role.')
      const nextLead = { ...oldLead, ...allowed }
      const nextHistory = [...history]
      const now = new Date()
      const newAssignments = []
      if (oldLead.assignedSalespersonId !== nextLead.assignedSalespersonId) {
        const assignee = findUser(nextLead.assignedSalespersonId)
        const assignment = createLeadAssignment({ lead: oldLead, actor: currentUser, assignee, users, assignments, now })
        newAssignments.push(assignment)
        setFollowups(reassignOpenFollowups(followups, leadId, assignee.userId))
        nextHistory.push(createHistoryEntry({ history: nextHistory, leadId, actionType: assignments.some(isLeadAssignment(leadId)) ? 'reassignment' : 'assignment', previousValue: oldLead.assignedSalespersonId, newValue: assignee.userId, performedByUserId: currentUser.userId, details: `${findUser(oldLead.assignedSalespersonId)?.fullName || 'Unassigned'} → ${assignee.fullName}.`, now }))
      }
      if (oldLead.leadStatus !== nextLead.leadStatus) nextHistory.push(createHistoryEntry({ history: nextHistory, leadId, actionType: 'status-change', previousValue: oldLead.leadStatus, newValue: nextLead.leadStatus, performedByUserId: currentUser.userId, details: 'Lead status updated.', now }))
      if (oldLead.followUpDate !== nextLead.followUpDate || oldLead.followUpTime !== nextLead.followUpTime) {
        setFollowups(updateFollowupSchedule(followups, nextLead, currentUser))
        nextHistory.push(createHistoryEntry({ history: nextHistory, leadId, actionType: oldLead.followUpDate ? 'follow-up-rescheduled' : 'follow-up-scheduled', previousValue: formatSchedule(oldLead), newValue: formatSchedule(nextLead), performedByUserId: currentUser.userId, details: 'Follow-up schedule updated.', now }))
      }
      if (hasOtherDetailsChanged(oldLead, nextLead)) nextHistory.push(createHistoryEntry({ history: nextHistory, leadId, actionType: 'lead-updated', previousValue: oldLead.priority, newValue: nextLead.priority, performedByUserId: currentUser.userId, details: 'Lead contact or profile details updated.', now }))
      setLeads(updateLeadRecord(leads, leadId, nextLead))
      if (newAssignments.length) setAssignments([...assignments, ...newAssignments])
      if (nextHistory.length !== history.length) setHistory(nextHistory)
      setSelectedEdit(null)
      setNotice('Lead changes saved for this session.')
    } catch (error) {
      logError(error, { filename: 'AllLeadsPage.jsx', functionName: 'handleSaveLead', context: 'Saving All Leads changes' })
      setPageError(error instanceof Error ? error.message : 'The lead could not be saved. Check its details and try again.')
    }
  }
  /** Delete a lead and prune every dependent collection to preserve in-session references. @param {object} lead @returns {void} */
  function handleConfirmDelete(lead) {
    try {
      if (!permissions.deleteLead) throw new Error('Only an authorized Center Coordinator can delete leads.')
      const remaining = removeLeadReferences({ leads, followups, comments, assignments, transfers, history }, lead.leadId)
      setLeads(remaining.leads); setFollowups(remaining.followups); setComments(remaining.comments)
      setAssignments(remaining.assignments); setTransfers(remaining.transfers); setHistory(remaining.history)
      setSelectedDelete(null); setSelectedView(null)
      setNotice(`${lead.fullName} and its related session records were removed.`)
    } catch (error) {
      logError(error, { filename: 'AllLeadsPage.jsx', functionName: 'handleConfirmDelete', context: 'Deleting lead and related records' })
      setPageError('The lead could not be removed. Please try again.')
    }
  }
  /** Complete a validated role-based handoff and update assignment, follow-up, transfer, and audit state. @param {string} destinationUserId @returns {void} */
  function handleConfirmTransfer(destinationUserId) {
    try {
      if (!selectedTransfer) throw new Error('Select an eligible lead before transferring.')
      const lead = findLead(leads, selectedTransfer.lead.leadId)
      const recipient = findUser(destinationUserId)
      const result = createRoleBasedTransfer({ lead, actor: currentUser, destinationUser: recipient, users, transfers, plan: selectedTransfer.plan })
      const assignment = createTransferAssignment({ lead, actor: currentUser, recipient, users, assignments })
      const entry = createHistoryEntry({ history, leadId: lead.leadId, actionType: 'transfer', previousValue: lead.leadStatus, newValue: result.lead.leadStatus, performedByUserId: currentUser.userId, details: `Transferred from ${currentUser.role} to ${recipient.role} (${recipient.fullName}).` })
      setLeads(updateLeadRecord(leads, lead.leadId, result.lead))
      setFollowups(reassignOpenFollowups(followups, lead.leadId, recipient.userId))
      setAssignments([...assignments, assignment]); setTransfers([...transfers, result.transfer]); setHistory([...history, entry])
      setSelectedTransfer(null); setTransferError('')
      setNotice(`Transferred to ${recipient.fullName}; status changed to ${result.lead.leadStatus}.`)
    } catch (error) {
      logError(error, { filename: 'AllLeadsPage.jsx', functionName: 'handleConfirmTransfer', context: 'Transferring lead to next role' })
      setTransferError(error instanceof Error ? error.message : 'The transfer could not be completed.')
    }
  }
  /** Add a comment for an authorized actor and record the comment in audit history. @param {string} leadId @param {string} text @returns {{valid: boolean, error: string}} */
  function handleAddComment(leadId, text) {
    try {
      const lead = findLead(leads, leadId)
      if (!canCommentOnLead({ actor: currentUser, lead })) return { valid: false, error: 'Comments are limited to staff assigned to this lead and Center Coordinators.' }
      const result = createLeadComment({ leadId, text, user: currentUser, comments })
      if (!result.valid) return { valid: false, error: result.error }
      const commentHistory = createHistoryEntry({ history, leadId, actionType: 'comment-added', previousValue: '', newValue: result.comment.commentText, performedByUserId: currentUser.userId, details: 'Comment added to lead.' })
      setComments([...comments, result.comment]); setHistory([...history, commentHistory])
      setNotice('Comment added to lead history.')
      return { valid: true, error: '' }
    } catch (error) {
      logError(error, { filename: 'AllLeadsPage.jsx', functionName: 'handleAddComment', context: 'Adding lead comment' })
      return { valid: false, error: 'The comment could not be added. Please try again.' }
    }
  }
  /** Dismiss the temporary operation notice. @returns {void} */
  function dismissNotice() { setNotice('') }
  /** Close the selected lead details dialog. @returns {void} */
  function closeView() { setSelectedView(null) }
  /** Close the selected lead editor. @returns {void} */
  function closeEdit() { setSelectedEdit(null) }
  /** Close the deletion confirmation. @returns {void} */
  function closeDelete() { setSelectedDelete(null) }
  /** Close transfer confirmation and clear its previous error. @returns {void} */
  function closeTransfer() { setSelectedTransfer(null); setTransferError('') }
  /** Move from details to the permitted lead editor. @returns {void} */
  function editViewedLead() { if (selectedView) setSelectedEdit(findRow(selectedView.lead.leadId, tableRows)?.lead || selectedView.lead); setSelectedView(null) }
  /** Resolve a row by lead ID for view and editor actions. @param {string} leadId @param {Array} rows @returns {object|null} */
  function findRow(leadId, rows) { for (const row of rows) if (row.lead.leadId === leadId) return row; return null }
  /** Resolve author names and roles and sort comments from oldest to newest. @param {object|null} row @returns {Array} */
  function commentsForLead(row) {
    if (!row) return []
    const selected = []
    for (const comment of comments) if (comment.leadId === row.lead.leadId) { const author = findUser(comment.userId); selected.push({ ...comment, authorName: author?.fullName || 'Innovex staff', authorRole: author?.role || 'Staff' }) }
    return sortLeadComments(selected)
  }
  /** Build a lead-specific chronological audit timeline from normalized history records. @param {object|null} row @returns {Array} */
  function timelineForLead(row) { return row ? buildLeadTimeline({ lead: row.lead, users, historyRecords: history }) : [] }
  /** Resolve an eligible next-stage handoff for the active acting user and lead. @param {object} lead @returns {object|null} */
  function transferPlanForLead(lead) { return getLeadTransferPlan({ lead, actor: currentUser, users, transfers }) }
  /** Test whether the current actor may add a comment to this lead. @param {object} lead @returns {boolean} */
  function mayCommentOnLead(lead) { return canCommentOnLead({ actor: currentUser, lead }) }
  /** Keep active staff users available for the demo identity selector. @param {object} user @returns {boolean} */
  function isActiveUser(user) { return user.active }
  /** Keep active recipients with the requested next-stage role. @param {object} user @returns {boolean} */
  function isTransferRecipient(user) { return Boolean(selectedTransfer && user.active && user.role === selectedTransfer.plan.destinationRole) }
  /** Render one active staff identity option. @param {object} user @returns {JSX.Element} */
  function renderActorOption(user) { return <option key={user.userId} value={user.userId}>{user.fullName} · {user.role}</option> }
  const activeUsers = users.filter(isActiveUser)
  const recipients = users.filter(isTransferRecipient)
  const selectedViewRow = selectedView ? findRow(selectedView.lead.leadId, tableRows) : null
  const transferLead = selectedTransfer?.lead || null

  return <>
    <PageHeader title="All Leads" />
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><p className="text-sm text-slate-500">Search and manage the complete Innovex lead register.</p><label className="flex items-center gap-2 text-xs font-medium text-slate-500">Acting staff<select aria-label="Acting staff identity" value={actorId} onChange={handleActorChange} className="max-w-64 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700">{activeUsers.map(renderActorOption)}</select></label></div>
    {notice && <div role="status" className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900 shadow-xs dark:border-emerald-700/60 dark:bg-emerald-900/40 dark:text-white"><span>{notice}</span><button type="button" onClick={dismissNotice} aria-label="Dismiss notice" className="rounded-md px-1.5 py-0.5 text-base leading-none opacity-75 transition hover:bg-emerald-200/50 hover:opacity-100 dark:hover:bg-emerald-800/60">×</button></div>}
    {(pageError || dataError || transferError) && <Card className="mb-4 p-4"><p role="alert" className="text-sm text-rose-700">{pageError || dataError || transferError}</p></Card>}
    <LeadTable mode="all" rows={tableRows} users={users} transferHistory={transfers} pendingFollowups={followups} permissions={{ canEdit: permissions.editAllFields || permissions.editStatus, canDelete: permissions.deleteLead, canTransfer: permissions.transferLead }} onView={handleView} onEdit={handleEdit} onDelete={handleDelete} onTransfer={handleTransfer} isTransferEligible={canTransferForLead} />
    <AllLeadDetailsModal lead={selectedViewRow?.lead || null} user={selectedViewRow?.user || null} comments={commentsForLead(selectedViewRow)} timeline={timelineForLead(selectedViewRow)} permissions={{ ...permissions, addComment: selectedViewRow ? mayCommentOnLead(selectedViewRow.lead) : false, canEdit: permissions.editAllFields || permissions.editStatus }} onClose={closeView} onEdit={editViewedLead} onAddComment={handleAddComment} />
    <AllLeadEditModal key={selectedEdit?.leadId || 'closed'} lead={selectedEdit} leads={leads} users={users} permissions={permissions} onClose={closeEdit} onSave={handleSaveLead} />
    <DeleteLeadModal lead={permissions.deleteLead ? selectedDelete : null} onClose={closeDelete} onConfirm={handleConfirmDelete} />
    <TransferLeadModal key={selectedTransfer ? `${transferLead.leadId}-${selectedTransfer.plan.destinationRole}` : 'transfer-closed'} lead={transferLead} recipients={recipients} destinationRole={selectedTransfer?.plan.destinationRole || 'Counsellor'} nextStatus={selectedTransfer?.plan.nextStatus || 'Walked-in'} error={transferError} onClose={closeTransfer} onConfirm={handleConfirmTransfer} />
  </>

  /** Pass the current user/role transfer eligibility check to the table action. @param {object} lead @returns {boolean} */
  function canTransferForLead(lead) { return Boolean(permissions.transferLead && transferPlanForLead(lead)) }
}

/** Restrict edit submissions to fields permitted for the active role. @param {object} changes @param {object} permissions @returns {object} */
function restrictChanges(changes, permissions) {
  const allowed = { ...changes }
  if (!permissions.editAllFields) for (const field of ['fullName', 'phone', 'email', 'priority', 'interestedProgram', 'location', 'notes', 'followUpDate', 'followUpTime']) delete allowed[field]
  if (!permissions.editSource) delete allowed.leadSource
  if (!permissions.editAssignment) delete allowed.assignedSalespersonId
  if (!permissions.editStatus) delete allowed.leadStatus
  return allowed
}

/** Find one staff record by stable user ID. @param {string} userId @returns {object|null} */
function findUser(userId) { for (const user of users) if (user.userId === userId) return user; return null }
/** Find a lead record by stable lead ID. @param {Array} records @param {string} leadId @returns {object|null} */
function findLead(records, leadId) { for (const lead of records) if (lead.leadId === leadId) return lead; return null }
/** Return a copied leads list with one lead replaced. @param {Array} records @param {string} leadId @param {object} nextLead @returns {Array} */
function updateLeadRecord(records, leadId, nextLead) {
  /** Replace only the requested lead record. @param {object} lead @returns {object} */
  function replaceLead(lead) { return lead.leadId === leadId ? nextLead : lead }
  return records.map(replaceLead)
}
/** Format a lead follow-up schedule for old/new audit values. @param {object} lead @returns {string} */
function formatSchedule(lead) { return lead.followUpDate ? `${lead.followUpDate}${lead.followUpTime ? ` ${lead.followUpTime}` : ''}` : '' }
/** Identify whether a lead already has assignment history. @param {string} leadId @returns {Function} */
  function isLeadAssignment(leadId) {
    /** Match assignment history for this lead. @param {object} item @returns {boolean} */
    function match(item) { return item.leadId === leadId }
    return match
  }
/** Detect changes to non-status lead profile data. @param {object} previous @param {object} next @returns {boolean} */
function hasOtherDetailsChanged(previous, next) {
  return ['fullName', 'phone', 'email', 'leadSource', 'priority', 'interestedProgram', 'location', 'notes'].some(hasChanged)
  /** Compare one permitted field between lead versions. @param {string} field @returns {boolean} */
  function hasChanged(field) { return previous[field] !== next[field] }
}
/** Update unfinished follow-up rows after editing its schedule. @param {Array} records @param {object} lead @param {object} currentUser @returns {Array} */
function updateFollowupSchedule(records, lead, currentUser) {
  let updated = false
  const next = []
  for (const item of records) {
    if (item.leadId === lead.leadId && item.status !== 'Completed' && !updated && lead.followUpDate) {
      next.push({ ...item, followUpDate: lead.followUpDate, followUpTime: lead.followUpTime || '', assignedUserId: lead.assignedSalespersonId, status: 'Pending' }); updated = true
    } else if (!(item.leadId === lead.leadId && item.status !== 'Completed' && !lead.followUpDate)) next.push(item)
  }
  if (lead.followUpDate && !updated) next.push({ followUpId: `F-LOCAL-${lead.leadId}`, leadId: lead.leadId, assignedUserId: lead.assignedSalespersonId || currentUser.userId, followUpDate: lead.followUpDate, followUpTime: lead.followUpTime || '', status: 'Pending', notes: 'Scheduled from All Leads.' })
  return next
}
